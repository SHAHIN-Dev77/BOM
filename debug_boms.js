const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const boms = await prisma.bomMaster.findMany({
    where: { category: { in: ["COOLING", "ELECTRICAL"] } },
    select: { id: true, modelName: true, series: true, version: true, category: true }
  });
  console.log(JSON.stringify(boms, null, 2));
}

main().finally(() => prisma.$disconnect());
