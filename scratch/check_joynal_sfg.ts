import { prisma } from '../src/lib/prisma';

async function main() {
  const joynal = await prisma.user.findFirst({
    where: { hrmsId: { contains: 'joynal', mode: 'insensitive' } }
  });
  console.log('Joynal User:', joynal);

  if (joynal) {
      console.log('Allowed Series:', joynal.allowedSeries);
  }

  const sfgCountBySeries = await prisma.sfg.groupBy({
    by: ['series'],
    _count: {
      _all: true
    }
  });
  console.log('SFG Count by Series:', sfgCountBySeries);

  const bomCountBySeries = await prisma.bomMaster.groupBy({
    by: ['series'],
    _count: {
      _all: true
    }
  });
  console.log('BOM Master Count by Series:', bomCountBySeries);

}

main().catch(console.error).finally(() => prisma.$disconnect());
