import { prisma } from "@/lib/prisma";

export async function getBomWithResolvedParts(id: string) {
  const bom = await prisma.bomMaster.findUnique({
    where: { id },
    include: {
      parts: {
        include: { 
          rawMaterials: {
            include: { rawMaterialMaster: true }
          }
        },
        orderBy: { createdAt: "asc" },
      },
      childBoms: {
        include: {
          parts: {
            include: { 
              rawMaterials: {
                include: { rawMaterialMaster: true }
              } 
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  } as any);

  if (!bom) return null;

  // Sequence mapping for sorting sub-BOMs
  const sequenceMap: Record<string, number> = {
    "STRUCTURAL": 1,
    "DOOR_PROFILE": 2,
    "TOP_PANEL": 3,
    "COOLING": 4,
    "ELECTRICAL": 5,
    "OTHERS": 6
  };

  // If it has child BOMs, we need to recursively resolve their parts
  if ((bom as any).childBoms?.length > 0) {
    // Sort child BOMs based on the requested sequence
    const sortedSubBoms = [...(bom as any).childBoms].sort((a, b) => 
      (sequenceMap[a.category] || 99) - (sequenceMap[b.category] || 99)
    );

    // Collect all parts from child BOMs + build per-sub-BOM price groups
    const resolvedSubParts: any[] = [];
    const childBomGroups: any[] = [];

    for (const child of sortedSubBoms) {
      const fullChild = await getBomWithResolvedParts(child.id);
      if (fullChild) {
        const childParts = (fullChild as any).parts || [];
        const childTotalPrice = childParts.reduce(
          (sum: number, part: any) => sum + calcPartPrice(part), 0
        );
        childBomGroups.push({
          id: child.id,
          category: child.category,
          modelName: child.modelName,
          version: child.version,
          partsCount: childParts.length,
          totalPrice: childTotalPrice,
        });
        resolvedSubParts.push(...childParts);
      }
    }
    
    // Combine with direct parts (individual parts added directly to this BOM)
    const allParts = [...resolvedSubParts, ...(bom as any).parts];
    
    return {
      ...bom,
      parts: allParts,
      childBomGroups,
    } as any;
  }

  return bom;
}

/**
 * Shared price calculation for a single Part record.
 * Uses stored rmConsumptionOracle as the ultimate fallback so
 * price always shows even when total/recipe fields are missing.
 */
export function calcPartPrice(part: any): number {
  const recipeSum = (part.rawMaterials || []).reduce(
    (s: number, rm: any) => s + (Number(rm.recipe) || 0), 0
  );
  const scale = recipeSum > 1.1 ? 100 : 1;

  return (part.rawMaterials || []).reduce((total: number, rm: any) => {
    // Live BOM consumption
    const liveBomCons =
      rm.total != null && rm.recipe != null
        ? Number(rm.total) * Number(rm.recipe) / scale
        : rm.rmConsumptionBom != null
          ? Number(rm.rmConsumptionBom)
          : null;

    // Oracle consumption (with allowance), or fall back to stored value
    const liveOracleCons =
      liveBomCons != null && rm.allowancePercent != null
        ? liveBomCons * (Number(rm.allowancePercent) / 100)
        : rm.rmConsumptionOracle != null
          ? Number(rm.rmConsumptionOracle)
          : 0;

    const rate = Number(rm.rawMaterialMaster?.rate) || 0;
    return total + liveOracleCons * rate;
  }, 0);
}
