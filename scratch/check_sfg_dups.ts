import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function check() {
  const sfgs = await prisma.sfg.findMany();
  const seen = new Set();
  const dups = [];

  for (const s of sfgs) {
    const key = `${s.recipeName}-${s.category}-${s.version}-${s.series}`;
    if (seen.has(key)) {
      dups.push(s);
    } else {
      seen.add(key);
    }
  }

  console.log("Duplicates found:", dups.length);
  if (dups.length > 0) {
    console.log(dups.map(d => ({ id: d.id, name: d.recipeName, v: d.version })));
  }
}

check();
