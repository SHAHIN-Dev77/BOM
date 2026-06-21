import { prisma } from '../src/lib/prisma';

async function main() {
  const emptySeriesBoms = await prisma.bomMaster.findMany({
    where: { 
      OR: [
        { series: '' },
        { series: null }
      ]
    },
    select: { id: true, modelName: true, series: true, category: true }
  });
  
  console.log(`Found ${emptySeriesBoms.length} BOMs with empty/null series.`);
  if (emptySeriesBoms.length > 0) {
    console.log('Sample BOMs:', emptySeriesBoms.slice(0, 5));
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
