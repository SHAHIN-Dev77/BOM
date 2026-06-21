import { prisma } from "../src/lib/prisma";

async function run() {
  const users = await prisma.user.findMany();
  console.log(JSON.stringify(users, null, 2));
}

run().catch(console.error).finally(() => prisma.$disconnect());
