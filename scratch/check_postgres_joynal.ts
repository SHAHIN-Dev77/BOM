import { prisma } from '../src/lib/prisma';

async function main() {
  const joynal = await prisma.user.findUnique({
    where: { hrmsId: '34410' },
    select: { id: true, name: true, allowedSeries: true, role: true }
  });
  console.log('Joynal in PostgreSQL:', joynal);

  // Also check if series '500' SFGs are visible via proper filter
  const allowed = (joynal?.allowedSeries || '').split(',').map(s => s.trim()).filter(Boolean);
  console.log('Allowed series array:', allowed);

  const sfgCount = await prisma.sfg.count({
    where: {
      OR: [
        { series: { in: allowed } },
        ...allowed.map((s: string) => ({ series: { contains: s } })),
        { updatedById: joynal?.id }
      ]
    }
  });
  console.log(`SFGs Joynal would see with current DB allowedSeries: ${sfgCount}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
