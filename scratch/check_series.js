const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const boms = await prisma.bomMaster.findMany({
    select: { series: true }
  });
  console.log("Unique series:", [...new Set(boms.map(b => b.series))]);
  
  const users = await prisma.user.findMany({
    select: { id: true, name: true, allowedSeries: true, role: true }
  });
  console.log("Users:", users);
}
main().catch(console.error).finally(() => prisma.$disconnect());
