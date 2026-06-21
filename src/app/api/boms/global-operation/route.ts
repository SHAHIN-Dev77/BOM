import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await req.json();
    const { operation, targetSfgCode, newSfgCode, newPartName, allowedSeries } = body;

    if (!operation || !targetSfgCode) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const seriesFilter = (allowedSeries && Array.isArray(allowedSeries) && allowedSeries.length > 0)
      ? { series: { in: allowedSeries } }
      : {};

    const affectedMasterBoms = new Set<string>();

    const getAffectedMasterBoms = async (subBomIds: string[]) => {
      const masters = await prisma.bomMaster.findMany({
        where: {
          category: { in: ["FULL", "MASTER"] },
          childBoms: { some: { id: { in: subBomIds } } }
        },
        select: { modelName: true, version: true }
      });
      masters.forEach(m => affectedMasterBoms.add(`${m.modelName} (Ver: ${m.version})`));
    };

    if (operation === "REMOVE") {
      const partsToRemove = await prisma.part.findMany({
        where: { sfgCode: targetSfgCode, ...seriesFilter },
        select: { id: true, bomMasterId: true }
      });
      
      const subBomIds = Array.from(new Set(partsToRemove.map(p => p.bomMasterId).filter(Boolean))) as string[];
      if (subBomIds.length > 0) await getAffectedMasterBoms(subBomIds);

      // Preserve the definition in the library by setting bomMasterId to null for all.
      // This effectively "removes them from BOMs" but keeps them in the global part list.
      // To prevent library clutter, we'll keep only ONE orphan and delete the others.
      const result = await prisma.$transaction(async (tx) => {
        if (partsToRemove.length === 0) return { count: 0 };
        
        const [first, ...others] = partsToRemove;
        
        // Disconnect the first one
        await tx.part.update({
          where: { id: first.id },
          data: { bomMasterId: null }
        });

        // Delete the others
        const deleteRes = await tx.part.deleteMany({
          where: { id: { in: others.map(o => o.id) } }
        });

        return { count: 1 + deleteRes.count };
      });
      
      return NextResponse.json({ 
        success: true, 
        count: result.count, 
        affectedBoms: Array.from(affectedMasterBoms) 
      });
    }

    if (operation === "REPLACE") {
      if (!newSfgCode) {
        return NextResponse.json({ error: "newSfgCode required for REPLACE" }, { status: 400 });
      }

      // Fetch the new SFG recipe
      const sourceSfg = await prisma.sfg.findUnique({
        where: { sfgCode: newSfgCode },
        include: { items: true },
      });

      if (!sourceSfg) {
        return NextResponse.json({ error: "New SFG not found" }, { status: 404 });
      }

      // Find all parts with the target SFG code
      const affectedParts = await prisma.part.findMany({
        where: { sfgCode: targetSfgCode, ...seriesFilter },
      });

      const subBomIds = Array.from(new Set(affectedParts.map(p => p.bomMasterId).filter(Boolean))) as string[];
      if (subBomIds.length > 0) await getAffectedMasterBoms(subBomIds);

      // Update each part (Transaction)
      const results = await prisma.$transaction(async (tx) => {
        let count = 0;
        for (const part of affectedParts) {
          // Delete old raw materials
          await tx.rawMaterial.deleteMany({
            where: { partId: part.id },
          });

          // Update part meta
          await tx.part.update({
            where: { id: part.id },
            data: {
              partName: newPartName || sourceSfg.recipeName,
              sfgCode: sourceSfg.sfgCode,
              recipeDimension: sourceSfg.version || "",
            },
          });

          // Create new raw materials
          await tx.rawMaterial.createMany({
            data: sourceSfg.items.map((item) => {
              const allowance = item.allowance ?? 100;
              const recipe = item.recipe || 0;
              return {
                partId: part.id,
                rawMaterialName: item.rawMaterialName || "",
                itemCode: item.itemCode || "N/A",
                uom: item.uom || "KG",
                recipe: recipe,
                allowancePercent: allowance,
                qty: 1,
                consumption: recipe,
                total: recipe,
                rmConsumptionBom: recipe,
                rmConsumptionOracle: recipe * (allowance / 100),
                sfgCode: sourceSfg.sfgCode, // Maintain link
              };
            }),
          });
          count++;
        }
        return count;
      });

      return NextResponse.json({ 
        success: true, 
        count: results, 
        affectedBoms: Array.from(affectedMasterBoms) 
      });
    }

    return NextResponse.json({ error: "Invalid operation" }, { status: 400 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Global operation failed" }, { status: 500 });
  }
}
