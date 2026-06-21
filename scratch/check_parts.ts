import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const parts = await prisma.part.findMany({
    select: {
      partName: true,
      declaredHead: true,
      series: true,
    },
    take: 20
  });
  console.log(JSON.stringify(parts, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
