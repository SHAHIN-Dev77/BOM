const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("Starting Sub-Assembly name migration...");
  
  const boms = await prisma.bomMaster.findMany({
    where: { category: { not: "FULL" } }
  });

  console.log(`Found ${boms.length} sub-assemblies to process.`);

  for (const bom of boms) {
    let finalModelName = bom.modelName;
    const series = bom.series || "N/A";
    const version = bom.version || "0101";
    
    // Clean up if version is already in modelName
    const cleanModelName = bom.modelName.split(" v")[0].split(" | ").pop();

    if (bom.category === "DOOR_PROFILE") {
      finalModelName = `${series} | ${bom.doorProfile || "N/A"} | ${version}`;
    } else if (bom.category === "TOP_PANEL") {
      finalModelName = `${series} | ${bom.topPanel || "N/A"} | ${version}`;
    } else {
      finalModelName = `${series} | ${cleanModelName} | ${version}`;
    }

    await prisma.bomMaster.update({
      where: { id: bom.id },
      data: { modelName: finalModelName }
    });
    console.log(`Updated: "${bom.modelName}" -> "${finalModelName}"`);
  }

  console.log("Migration complete.");
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
