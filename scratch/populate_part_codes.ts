import { PrismaClient } from "@prisma/client";
import * as dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log("Starting Part Code migration...");

  const parts = await prisma.part.findMany({
    orderBy: { createdAt: "asc" },
  });

  let counter = 1;
  for (const part of parts) {
    const partCode = `P${counter.toString().padStart(4, "0")}`;
    await prisma.part.update({
      where: { id: part.id },
      data: { partCode },
    });
    console.log(`Updated Part ${part.id}: ${partCode}`);
    counter++;
  }

  console.log("Migration finished.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
