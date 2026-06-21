import { prisma } from "../src/lib/prisma";

async function main() {
  // Find the most recent non-library BOM (sub-bom or full)
  const bom = await prisma.bomMaster.findFirst({
    where: { category: { in: ["STRUCTURAL", "COOLING", "ELECTRICAL", "FULL", "DOOR_PROFILE", "TOP_PANEL"] } },
    orderBy: { createdAt: "desc" },
    include: {
      parts: {
        include: {
          rawMaterials: {
            include: { rawMaterialMaster: true },
          },
        },
        take: 3,
      },
    },
  });

  if (!bom) { console.log("No BOM found"); return; }

  console.log(`\nBOM: ${bom.modelName} | Category: ${bom.category}`);
  for (const part of bom.parts) {
    console.log(`\n  Part: ${part.partName}`);
    for (const rm of part.rawMaterials) {
      console.log(`    RM: ${rm.rawMaterialName}`);
      console.log(`       itemCode: ${rm.itemCode}`);
      console.log(`       rawMaterialMaster: ${rm.rawMaterialMaster ? `rate=${rm.rawMaterialMaster.rate}` : "NULL ← missing linkage"}`);
      console.log(`       rmConsumptionOracle: ${rm.rmConsumptionOracle}`);
      console.log(`       allowancePercent: ${rm.allowancePercent}`);
      console.log(`       recipe: ${rm.recipe}, total: ${rm.total}`);
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
