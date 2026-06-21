const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  try {
    console.log("SFG Count:", await prisma.sfg.count());
    console.log("SfgItem Count:", await prisma.sfgItem.count());
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}
main();
