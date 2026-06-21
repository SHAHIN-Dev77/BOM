import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const body = await req.json();
    const { parts, defaultSeries, defaultVersion } = body;

    if (!Array.isArray(parts)) {
      return NextResponse.json({ error: "Invalid data format" }, { status: 400 });
    }

    const results = await prisma.$transaction(async (tx) => {
      const createdParts = [];

      // 1. Find the starting point for incremental R-codes
      const lastSfg = await tx.sfg.findFirst({
        where: { sfgCode: { startsWith: "R" } },
        orderBy: { sfgCode: "desc" },
      });

      let nextRNum = 1;
      if (lastSfg) {
        const match = lastSfg.sfgCode.match(/R(\d+)/);
        if (match) {
          nextRNum = parseInt(match[1]) + 1;
        }
      }

      // 1.1 Find the starting point for incremental P-codes
      const lastPartCode = await (tx as any).part.findFirst({
        where: { partCode: { startsWith: "P" } },
        orderBy: { partCode: "desc" },
      });

      let nextPNum = 1;
      if (lastPartCode?.partCode) {
        const match = lastPartCode.partCode.match(/P(\d+)/);
        if (match) nextPNum = parseInt(match[1]) + 1;
      }

      for (const partData of parts) {
        const {
          partName,
          partCode,
          declaredHead,
          sfgSeries,
          sfgVersion,
          partSeries,
          partVersion,
          segmentName,
          sfgCode: providedSfgCode,
          sfgName,
          category,
          rawMaterials
        } = partData;

        const normalizedCategory = category ? category.toUpperCase() : null;
        let activeSfgSeries = sfgSeries || defaultSeries;
        let activeSfgVersion = sfgVersion;
        let activePartSeries = partSeries || defaultSeries;
        let activePartVersion = partVersion;

        // Auto-generate SFG version if missing but category is present
        if (!activeSfgVersion && normalizedCategory) {
          const existingSfgs = await tx.sfg.findMany({
            where: {
              recipeName: sfgName || partName,
              category: normalizedCategory,
              series: activeSfgSeries || null
            },
            select: { version: true }
          });

          const numbers = existingSfgs
            .map(s => {
              if (!s.version || !s.version.startsWith(normalizedCategory)) return 0;
              const numPart = s.version.substring(normalizedCategory.length);
              return parseInt(numPart) || 0;
            })
            .filter(n => n > 0);

          const nextNum = numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
          activeSfgVersion = `${normalizedCategory}${nextNum.toString().padStart(2, "0")}`;
        }

        // Fallbacks
        if (!activeSfgVersion) activeSfgVersion = defaultVersion || "V1.0";
        if (!activePartVersion) activePartVersion = defaultVersion || "V1.0";

        // 2. Generate or use SFG Code
        let sfgCode = providedSfgCode;
        if (!sfgCode) {
          sfgCode = `R${nextRNum.toString().padStart(4, "0")}`;
          nextRNum++;
        }

        // 2.1 Generate or use Part Code
        let activePartCode = partCode;
        if (!activePartCode) {
          activePartCode = `P${nextPNum.toString().padStart(4, "0")}`;
          nextPNum++;
        }

        // Uniqueness check: partName + activePartVersion + activePartSeries
        // We ignore the partCode in the check because it might be auto-generated differently
        const existingPart = await tx.part.findFirst({
          where: {
            partName: partName.trim(),
            recipeDimension: activePartVersion ? activePartVersion.trim() : null,
            series: activePartSeries ? activePartSeries.trim() : null,
          },
        });

        if (existingPart) {
          console.log(`Skipping duplicate part: ${partName} (${activePartVersion})`);
          continue;
        }

        // 1.5 Ensure Series exist in SeriesMaster
        const seriesToEnsure = Array.from(new Set([activeSfgSeries, activePartSeries].filter(Boolean)));
        for (const s of (seriesToEnsure as string[])) {
          await tx.seriesMaster.upsert({
            where: { name: s },
            update: {},
            create: { name: s },
          });
        }

        // 1.6 Ensure Category exists in SfgCategoryMaster
        if (normalizedCategory) {
          await tx.sfgCategoryMaster.upsert({
            where: { name: normalizedCategory },
            update: {},
            create: { name: normalizedCategory },
          });
        }

        // 2. Ensure SFG Master exists
        await tx.sfg.upsert({
          where: { sfgCode },
          update: { 
            recipeName: sfgName || partName, 
            series: activeSfgSeries || null, 
            version: activeSfgVersion,
            category: normalizedCategory
          },
          create: { 
            sfgCode, 
            recipeName: sfgName || partName, 
            series: activeSfgSeries || null, 
            version: activeSfgVersion,
            category: normalizedCategory
          },
        });

        // 3. Create the Part
        const part = await tx.part.create({
          data: {
            partName,
            partCode: activePartCode,
            declaredHead,
            series: (activePartSeries && activePartSeries !== "") ? activePartSeries : null,
            segmentName,
            recipeDimension: activePartVersion,
            sfgCode: (sfgCode && sfgCode !== "") ? sfgCode : null,
            addedById: session?.user?.id || null,
          },
        });

        // 4. Process Raw Materials
        if (Array.isArray(rawMaterials)) {
          for (const rm of rawMaterials) {
            const {
              itemCode, rawMaterialName, uom, qty, recipe, consumption,
              allowancePercent
            } = rm;

            if (itemCode != null && itemCode !== "") {
              await tx.rawMaterialMaster.upsert({
                where: { itemCode },
                update: { name: rawMaterialName || "Unknown Material", uom: uom || "KG" },
                create: { itemCode, name: rawMaterialName || "Unknown Material", uom: uom || "KG" },
              });
            }

            const activeQty = parseFloat(String(qty)) || 1;
            const activeRecipe = parseFloat(String(recipe)) || 0;
            const activeConsumption = parseFloat(String(consumption)) || 0;
            const activeAllowance = parseFloat(String(allowancePercent)) || 0;

            const activeTotal = activeQty * activeConsumption;
            const activeBomCons = (activeTotal * activeRecipe) / 100;
            const activeOracleCons = activeBomCons * (activeAllowance / 100);

            await tx.rawMaterial.create({
              data: {
                partId: part.id,
                itemCode: (itemCode && itemCode !== "") ? itemCode : null,
                rawMaterialName,
                uom,
                qty: activeQty,
                recipe: activeRecipe,
                consumption: activeConsumption,
                total: activeTotal,
                rmConsumptionBom: activeBomCons,
                rmConsumptionOracle: activeOracleCons,
                allowancePercent: activeAllowance,
                sfgCode: (sfgCode && sfgCode !== "") ? sfgCode : null,
              }
            });

            if (itemCode) {
              const sfgRecord = await tx.sfg.findUnique({ where: { sfgCode } });
              if (sfgRecord) {
                const existingSfgItem = await tx.sfgItem.findFirst({
                  where: { sfgId: sfgRecord.id, itemCode }
                });

                if (!existingSfgItem) {
                  await tx.sfgItem.create({
                    data: {
                      sfgId: sfgRecord.id,
                      itemCode: itemCode,
                      rawMaterialName: rawMaterialName || "",
                      uom: uom || "KG",
                      recipe: activeRecipe,
                      allowance: activeAllowance || 100,
                    }
                  });
                }
              }
            }
          }
        }
        createdParts.push(part);
      }
      return createdParts;
    }, {
      timeout: 60000
    });

    return NextResponse.json({ success: true, count: results.length });
  } catch (error: any) {
    console.error("Bulk Part Import Error:", error);
    return NextResponse.json({ error: "Failed to import parts", details: error.message }, { status: 500 });
  }
}
