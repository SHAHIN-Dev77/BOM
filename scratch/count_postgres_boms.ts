import { prisma } from '../src/lib/prisma';

async function main() {
  const count = await prisma.bomMaster.count();
  console.log(`Total BOMs in Postgres: ${count}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
