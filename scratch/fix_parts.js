const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("Fetching parts with bomMasterId != null and missing series/partCode...");
  const parts = await prisma.part.findMany({
    where: {
      bomMasterId: { not: null },
      OR: [
        { series: null },
        { partCode: null }
      ]
    }
  });
  
  console.log(`Found ${parts.length} parts to fix.`);

  for (const part of parts) {
    // try to find the original part
    const originalPart = await prisma.part.findFirst({
      where: {
        partName: part.partName,
        declaredHead: part.declaredHead,
        bomMasterId: null,
        series: { not: null }
      }
    });

    if (originalPart) {
      console.log(`Fixing part ${part.partName} (${part.id}) -> series: ${originalPart.series}, partCode: ${originalPart.partCode}`);
      await prisma.part.update({
        where: { id: part.id },
        data: {
          series: originalPart.series,
          partCode: originalPart.partCode
        }
      });
    } else {
        // try finding in SFG
        const sourceSfg = await prisma.sfg.findFirst({
            where: {
                recipeName: part.partName,
                series: { not: null }
            }
        });
        if (sourceSfg) {
            console.log(`Fixing part ${part.partName} from SFG (${part.id}) -> series: ${sourceSfg.series}, sfgCode: ${sourceSfg.sfgCode}`);
            await prisma.part.update({
                where: { id: part.id },
                data: {
                    series: sourceSfg.series,
                    partCode: sourceSfg.sfgCode
                }
            });
        }
    }
  }

  console.log("Done.");
}

main().catch(console.error).finally(() => prisma.$disconnect());
