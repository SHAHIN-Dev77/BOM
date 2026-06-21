import { prisma } from '../src/lib/prisma';

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, hrmsId: true, allowedSeries: true, role: true }
  });
  console.log('All Users:', users);
}

main().catch(console.error).finally(() => prisma.$disconnect());
