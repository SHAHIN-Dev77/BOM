const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fix() {
  console.log("Fixing sfgItems...");
  const sfgItems = await prisma.sfgItem.findMany();
  for (const item of sfgItems) {
    if (item.itemCode) {
      await prisma.rawMaterialMaster.upsert({
        where: { itemCode: item.itemCode },
        update: {},
        create: {
          itemCode: item.itemCode,
          name: item.rawMaterialName || "Unknown",
          uom: item.uom || "KG"
        }
      });
    }
  }
  console.log("Fixing rawMaterials...");
  const rawMaterials = await prisma.rawMaterial.findMany();
  for (const rm of rawMaterials) {
    if (rm.itemCode) {
      await prisma.rawMaterialMaster.upsert({
        where: { itemCode: rm.itemCode },
        update: {},
        create: {
          itemCode: rm.itemCode,
          name: rm.rawMaterialName || "Unknown",
          uom: rm.uom || "KG"
        }
      });
    }
  }
  console.log("Done fixing data");
}
fix().catch(console.error).finally(() => prisma.$disconnect());
