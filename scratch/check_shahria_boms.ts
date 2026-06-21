import { prisma } from '../src/lib/prisma';

async function main() {
  const shahriaBoms = await prisma.bomMaster.findMany({
    where: { updatedById: 'cmozekm2v0000u0wr7b1hfesu' },
  });
  console.log(`Shahria created/updated ${shahriaBoms.length} BOMs.`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
