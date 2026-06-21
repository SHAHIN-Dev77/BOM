import { prisma } from '../src/lib/prisma';

async function main() {
  const allowed = "160,185,500".split(",").map(s => s.trim()).filter(Boolean);
  const whereClause = {
    OR: [
      { series: { in: allowed } },
      ...allowed.map(s => ({ series: { contains: s } })),
      { updatedById: 'cmotlpmxf00004swrey0a4dh4' } // Joynal's ID
    ]
  };

  const sfgs = await prisma.sfg.findMany({
    where: whereClause,
  });

  console.log(`Found ${sfgs.length} SFGs for Joynal.`);

  if (sfgs.length > 0) {
     console.log('First SFG:', sfgs[0].series);
  } else {
     const allSfgs = await prisma.sfg.findMany();
     console.log(`There are ${allSfgs.length} SFGs in total.`);
     if (allSfgs.length > 0) {
        console.log('Sample SFG series:', allSfgs[0].series);
     }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
