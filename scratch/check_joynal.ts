import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function check() {
  const joynal = await prisma.user.findFirst({
    where: { name: { contains: "joynal", mode: 'insensitive' } }
  });

  console.log("Joynal User Info:", JSON.stringify(joynal, null, 2));

  const sfgCount = await prisma.sfg.count({
    where: { series: "500" }
  });

  console.log("Total SFGs with series '500':", sfgCount);

  const sampleSfgs = await prisma.sfg.findMany({
    take: 5,
    select: { sfgCode: true, series: true }
  });

  console.log("Sample SFGs in DB:", JSON.stringify(sampleSfgs, null, 2));

  const allSeries = await prisma.seriesMaster.findMany();
  console.log("All Series in SeriesMaster:", allSeries.map(s => s.name));
}

check();
