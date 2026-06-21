import { prisma } from '../src/lib/prisma';

async function main() {
  const allBoms = await prisma.bomMaster.findMany({
    select: { id: true, category: true, updatedById: true, series: true }
  });
  
  const withoutCreator = allBoms.filter(b => !b.updatedById);
  
  console.log(`Total BOMs: ${allBoms.length}`);
  console.log(`BOMs without updatedById: ${withoutCreator.length}`);
  
  if (withoutCreator.length > 0) {
     console.log('Sample BOMs without creator:', withoutCreator.slice(0, 3));
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
