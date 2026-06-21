import { prisma } from "./src/lib/prisma";

async function test() {
  try {
    const boms = await prisma.bomMaster.findMany();
    console.log("BOMs:", boms.length);
    if (boms.length > 0) {
      console.log("First BOM category:", boms[0].category);
    }
  } catch (e) {
    console.error("Prisma Error:", e);
  }
}

test();
