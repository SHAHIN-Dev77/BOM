import { prisma } from '../src/lib/prisma';

async function main() {
  const bomCountByCategory = await prisma.bomMaster.groupBy({
    by: ['category'],
    _count: {
      _all: true
    }
  });
  console.log('BOM Master Count by Category:', bomCountByCategory);
}

main().catch(console.error).finally(() => prisma.$disconnect());
