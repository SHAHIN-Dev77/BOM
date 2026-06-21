import { prisma } from '../src/lib/prisma';

async function main() {
  const users = await prisma.user.findMany();
  console.log(`Total users in Postgres: ${users.length}`);
  users.forEach(u => {
    console.log(`User: ${u.name} | HRMS: ${u.hrmsId} | Allowed: ${u.allowedSeries}`);
  });
}

main().catch(console.error).finally(() => prisma.$disconnect());
