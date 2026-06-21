import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function GET(req: Request) {
  try {
    const session = await auth();
    const { searchParams } = new URL(req.url);
    const simple = searchParams.get("simple") === "true";

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // SFG Library is visible to all authenticated users regardless of series access.
    // Series-based filtering is available in the UI only.
    const whereClause: any = {};

    const sfgs = await prisma.sfg.findMany({
      where: whereClause,
      include: { 
        items: {
          include: { rawMaterialMaster: true }
        },
        updatedBy: {
          select: { name: true, hrmsId: true }
        }
      },
      orderBy: { createdAt: "desc" },
    });

    if (simple) {
      const enriched = await Promise.all(sfgs.map(async (sfg) => {
        const count = await prisma.part.count({ where: { sfgCode: sfg.sfgCode } });
        return { ...sfg, usageCount: count };
      }));
      return NextResponse.json(enriched);
    }

    const enrichedSfgs = await Promise.all(sfgs.map(async (sfg) => {
      // ... (existing enrichment logic)
      const parts = await prisma.part.findMany({
        where: { sfgCode: sfg.sfgCode },
        select: { 
          bomMasterId: true, 
          bomMaster: { select: { category: true, id: true } } 
        }
      });
      
      let usageCount = parts.length;
      let fullBomIds = new Set<string>();
      const checkedSubBoms = new Set<string>();

      for (const p of parts) {
        if (!p.bomMaster) continue;
        
        if (p.bomMaster.category === 'FULL' || p.bomMaster.category === 'MASTER') {
          fullBomIds.add(p.bomMaster.id);
        } else if (p.bomMasterId && !checkedSubBoms.has(p.bomMasterId)) {
          checkedSubBoms.add(p.bomMasterId);
          // Find all parents of this sub-BOM that are FULL/MASTER
          const subBom = await prisma.bomMaster.findUnique({
            where: { id: p.bomMasterId },
            include: { 
              parentBoms: { 
                where: { category: { in: ['FULL', 'MASTER'] } },
                select: { id: true } 
              } 
            }
          }) as any;
          
          if (subBom?.parentBoms) {
            subBom.parentBoms.forEach((m: any) => fullBomIds.add(m.id));
          }
        }
      }

      return {
        ...sfg,
        usageCount,
        fullBomCount: fullBomIds.size
      };
    }));

    return NextResponse.json(enrichedSfgs);
  } catch (error) {
    console.error("GET SFG Error:", error);
    return NextResponse.json({ error: "Failed to fetch SFGs" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let sfgCode = "";
  try {
    const session = await auth();
    const body = await req.json();
    sfgCode = body.sfgCode;
    let { recipeName, series, category, version, items } = body;

    if (!sfgCode || !recipeName || !Array.isArray(items)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Auto-generate version if missing but category is present
    if (!version && category) {
      const existingSfgs = await prisma.sfg.findMany({
        where: { recipeName, category, series: series || null },
        select: { version: true }
      });

      const numbers = existingSfgs
        .map(s => {
          if (!s.version || !s.version.startsWith(category)) return 0;
          const numPart = s.version.substring(category.length);
          return parseInt(numPart) || 0;
        })
        .filter(n => n > 0);

      const nextNum = numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
      version = `${category}${nextNum.toString().padStart(2, "0")}`;
    } else if (!version) {
      version = "V1.0";
    }

    // 1. Duplicate Recipe Check
    const allSfgs = await prisma.sfg.findMany({
      where: { sfgCode: { not: sfgCode } }, // Ignore current SFG if updating
      include: { items: true }
    });

    const incomingRecipe = items.map(it => ({ itemCode: it.itemCode, recipe: parseFloat(it.recipe) || 0 }))
      .sort((a, b) => a.itemCode.localeCompare(b.itemCode));

    for (const existing of allSfgs) {
      if (existing.items.length !== incomingRecipe.length) continue;

      const existingRecipeSorted = existing.items.map(it => ({ itemCode: it.itemCode, recipe: it.recipe }))
        .sort((a, b) => a.itemCode.localeCompare(b.itemCode));

      const isIdentical = incomingRecipe.every((item, idx) => 
        item.itemCode === existingRecipeSorted[idx].itemCode && 
        Math.abs(item.recipe - existingRecipeSorted[idx].recipe) < 0.0001
      );

      if (isIdentical) {
        return NextResponse.json({ 
          error: `Duplicate Recipe Found! This exact recipe already exists under SFG Code: "${existing.sfgCode}"` 
        }, { status: 400 });
      }
    }

    // 2. Delete existing SFG if it exists to ensure a fresh start
    const existingSfg = await prisma.sfg.findUnique({ where: { sfgCode } });
    
    const sfg = await prisma.$transaction(async (tx) => {
      let createdOrUpdatedSfg;
      if (existingSfg) {
        // Delete old items
        await tx.sfgItem.deleteMany({ where: { sfgId: existingSfg.id } });
        createdOrUpdatedSfg = await tx.sfg.update({
          where: { sfgCode },
          data: {
            recipeName,
            series: series || null,
            category: category || null,
            version,
            updatedById: session?.user?.id || null,
            items: {
              create: items.map((item: any) => ({
                rawMaterialMaster: { connect: { itemCode: item.itemCode } },
                rawMaterialName: item.rawMaterialName || "",
                uom: item.uom || "KG",
                recipe: parseFloat(item.recipe) || 0,
                allowance: parseFloat(item.allowance) || 100,
              })),
            },
          },
          include: { items: true, updatedBy: { select: { name: true, hrmsId: true } } },
        });

        // Cascade updates to Parts and their RawMaterials
        const linkedParts = await tx.part.findMany({
          where: { sfgCode },
          include: { rawMaterials: true }
        });

        for (const part of linkedParts) {
          // Find the first RawMaterial to determine the part's global Qty/Consumption
          // Typically all raw materials in a part share the same qty and consumption.
          let globalQty = 1;
          let globalCons = 1;
          if (part.rawMaterials.length > 0) {
            globalQty = part.rawMaterials[0].qty || 1;
            globalCons = part.rawMaterials[0].consumption || 1;
          }
          
          // Delete old raw materials that came from this SFG
          await tx.rawMaterial.deleteMany({
            where: { partId: part.id }
          });
          
          // Recreate raw materials with updated recipe from the new SFG
          for (const item of items) {
            const recipe = parseFloat(item.recipe) || 0;
            const allowance = parseFloat(item.allowance) || 100;
            const total = globalQty * globalCons;
            const rmConsumptionBom = (total * recipe) / 100;
            const rmConsumptionOracle = rmConsumptionBom * (allowance / 100);

            await tx.rawMaterial.create({
              data: {
                partId: part.id,
                itemCode: item.itemCode,
                rawMaterialName: item.rawMaterialName || "",
                uom: item.uom || "KG",
                sfgCode: sfgCode,
                qty: globalQty,
                consumption: globalCons,
                total: total,
                recipe: recipe,
                allowancePercent: allowance,
                rmConsumptionBom: rmConsumptionBom,
                rmConsumptionOracle: rmConsumptionOracle
              }
            });
          }
        }

      } else {
        createdOrUpdatedSfg = await tx.sfg.create({
          data: {
            sfgCode,
            recipeName,
            series: series || null,
            category: category || null,
            version,
            updatedById: session?.user?.id || null,
            items: {
              create: items.map((item: any) => ({
                rawMaterialMaster: { connect: { itemCode: item.itemCode } },
                rawMaterialName: item.rawMaterialName || "",
                uom: item.uom || "KG",
                recipe: parseFloat(item.recipe) || 0,
                allowance: parseFloat(item.allowance) || 100,
              })),
            },
          },
          include: { items: true, updatedBy: { select: { name: true, hrmsId: true } } },
        });
      }

      return createdOrUpdatedSfg;
    });

    return NextResponse.json(sfg);
  } catch (error: any) {
    console.error("SFG Creation Error:", error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: `SFG Code "${sfgCode}" already exists` }, { status: 400 });
    }
    return NextResponse.json({ 
      error: "Failed to create SFG", 
      details: error.message 
    }, { status: 500 });
  }
}


