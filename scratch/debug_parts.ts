import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("Checking parts via lib/prisma...");
  const parts = await prisma.part.findMany({ take: 5 });
  console.log(JSON.stringify(parts, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
