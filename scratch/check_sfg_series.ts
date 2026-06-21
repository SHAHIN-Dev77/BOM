import { prisma } from '../src/lib/prisma';

async function main() {
  const joynalId = 'cmotlpmxf00004swrey0a4dh4';
  const joynalSeries = ['160', '185', '500'];

  const allSfgs = await prisma.sfg.findMany({
    select: { sfgCode: true, series: true, updatedById: true }
  });

  console.log(`Total SFGs in DB: ${allSfgs.length}`);
  
  const seriesValues = [...new Set(allSfgs.map(s => s.series))];
  console.log('Unique SFG series values:', seriesValues);

  const joynalOwned = allSfgs.filter(s => s.updatedById === joynalId);
  console.log(`SFGs owned by Joynal: ${joynalOwned.length}`);

  // Test the filter as the API would apply
  const filtered = allSfgs.filter(sfg => {
    if (sfg.updatedById === joynalId) return true;
    const seriesArr = joynalSeries;
    return seriesArr.some(s => sfg.series === s || (sfg.series || '').includes(s));
  });
  console.log(`SFGs Joynal should see (series 160,185,500 + owned): ${filtered.length}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
