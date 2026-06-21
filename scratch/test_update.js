const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  try {
    // Find a BOM that has at least one part
    const bom = await prisma.bomMaster.findFirst({
      where: { category: { notIn: ['FULL', 'MASTER'] } },
      include: { parts: true }
    });
    if (!bom) return console.log("No BOM found");
    
    // Find a part from somewhere else
    const otherPart = await prisma.part.findFirst({
      where: { bomMasterId: { not: bom.id } },
      include: { rawMaterials: true }
    });
    if (!otherPart) return console.log("No other part found");
    
    console.log(`Testing addition of part ${otherPart.id} to BOM ${bom.id}`);
    
    // Simulate the creation
    await prisma.part.create({
      data: {
        partName: otherPart.partName,
        declaredHead: otherPart.declaredHead,
        segmentName: otherPart.segmentName,
        recipeDimension: otherPart.recipeDimension,
        bomMasterId: bom.id,
        rawMaterials: {
          create: otherPart.rawMaterials.map((rm) => ({
            sl: rm.sl, qty: rm.qty, consumption: rm.consumption, total: rm.total,
            recipe: rm.recipe, rmConsumptionBom: rm.rmConsumptionBom,
            allowancePercent: rm.allowancePercent, rmConsumptionOracle: rm.rmConsumptionOracle,
            uom: rm.uom, sfgCode: rm.sfgCode, itemCode: rm.itemCode, rawMaterialName: rm.rawMaterialName,
          })),
        },
      },
    });
    console.log("Success!");
  } catch (e) {
    console.error("FAILED:");
    console.error(e.message);
  } finally {
    await prisma.$disconnect();
  }
}
test();
