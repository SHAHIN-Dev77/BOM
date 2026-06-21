import { prisma } from '../src/lib/prisma';

async function main() {
  const joynalId = 'cmotlpmxf00004swrey0a4dh4';
  const boms500 = await prisma.bomMaster.findMany({
    where: { series: '500' },
    select: { id: true, modelName: true, series: true, updatedById: true }
  });
  
  console.log(`Found ${boms500.length} BOMs in series 500.`);
  const joynalOwned = boms500.filter(b => b.updatedById === joynalId);
  console.log(`BOMs in series 500 owned by Joynal: ${joynalOwned.length}`);
  
  if (joynalOwned.length > 0) {
    console.log('Sample owned BOMs:', joynalOwned.slice(0, 3));
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
