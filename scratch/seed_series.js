const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const boms = await prisma.bomMaster.findMany({ select: { series: true } });
  const parts = await prisma.part.findMany({ select: { series: true } });
  const sfgs = await prisma.sfg.findMany({ select: { series: true } });

  const allSeriesStrings = [
    ...boms.map(b => b.series),
    ...parts.map(p => p.series),
    ...sfgs.map(s => s.series),
    "500", "600", "700", "800", "900" // Hardcoded defaults
  ];

  const uniqueSeries = Array.from(new Set(allSeriesStrings.filter(Boolean)));

  console.log("Found unique series:", uniqueSeries);

  for (const s of uniqueSeries) {
    await prisma.seriesMaster.upsert({
      where: { name: s },
      update: {},
      create: { name: s }
    });
  }
  
  console.log("SeriesMaster seeded successfully!");
}

main().catch(console.error).finally(() => prisma.$disconnect());
