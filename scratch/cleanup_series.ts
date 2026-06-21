import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.seriesMaster.deleteMany({
    where: {
      name: {
        not: "500",
      },
    },
  });
  console.log(`Deleted ${result.count} series records. Only '500' remains.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
