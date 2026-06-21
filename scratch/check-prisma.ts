import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Part create fields:');
  // We can't easily introspect the type at runtime, but we can try to trigger a type error or use a trick
}

main();
