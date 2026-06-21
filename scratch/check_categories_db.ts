import { prisma } from "../src/lib/prisma";

async function check() {
  try {
    const count = await prisma.sfgCategoryMaster.count();
    console.log("SfgCategoryMaster count:", count);
    const sample = await prisma.sfgCategoryMaster.findFirst();
    console.log("Sample category:", sample);
  } catch (e: any) {
    console.error("DB Error:", e.message);
  }
}

check();
