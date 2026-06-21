const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  try {
    const rm = await prisma.rawMaterialMaster.findUnique({
      where: { itemCode: "276228" }
    });
    console.log("Material 276228:", rm);
  } catch (e) {
    console.error("Error:", e.message);
  } finally {
    await prisma.$disconnect();
  }
}

check();
