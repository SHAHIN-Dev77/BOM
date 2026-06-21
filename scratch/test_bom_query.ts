import { prisma } from '../src/lib/prisma';

async function main() {
  const userId = 'cmotlpmxf00004swrey0a4dh4'; // Joynal
  const userAllowedSeries = '160,185,500';
  const INTERMEDIATE_CATEGORIES = ["STRUCTURAL", "DOOR_PROFILE", "TOP_PANEL", "COOLING", "ELECTRICAL", "OTHERS"];

  console.log("Allowed Series Array:", userAllowedSeries?.split(",").map((s: string) => s.trim()).filter(Boolean));

  const boms = await prisma.bomMaster.findMany({
    where: { 
      category: { in: INTERMEDIATE_CATEGORIES },
      OR: [
        { updatedById: userId },
        { series: { in: userAllowedSeries?.split(",").map((s: string) => s.trim()).filter(Boolean) || [] } }
      ]
    },
    include: { 
      updatedBy: { select: { name: true, hrmsId: true } }
    },
    orderBy: { updatedAt: "desc" },
  }) as any[];

  console.log(`Found ${boms.length} intermediate BOMs for Joynal.`);

  const allBoms = await prisma.bomMaster.findMany({
      where: { category: { in: INTERMEDIATE_CATEGORIES } }
  });
  console.log(`There are ${allBoms.length} intermediate BOMs in TOTAL.`);

  if (allBoms.length > 0) {
      console.log('Sample BOM series:', allBoms[0].series);
      console.log('Sample BOM updatedById:', allBoms[0].updatedById);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
