import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("Starting cleanup of redundant orphaned parts...");

  // 1. Get all part names that ARE used in BOMs
  const keepers = await prisma.part.findMany({
    where: { bomMasterId: { not: null } },
    select: { partName: true }
  });
  const keeperNames = new Set(keepers.map(p => p.partName));

  console.log(`Found ${keeperNames.size} unique part names used in BOMs.`);

  // 2. Find parts with no BOM that match a keeper name
  const redundantParts = await prisma.part.findMany({
    where: {
      bomMasterId: null,
      partName: { in: Array.from(keeperNames) }
    },
    select: { id: true, partName: true }
  });

  console.log(`Found ${redundantParts.length} redundant orphaned parts.`);

  if (redundantParts.length === 0) {
    console.log("No redundant parts to delete.");
    return;
  }

  // 3. Delete them
  const idsToDelete = redundantParts.map(p => p.id);
  const deleteResult = await prisma.part.deleteMany({
    where: { id: { in: idsToDelete } }
  });

  console.log(`Successfully deleted ${deleteResult.count} redundant parts.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
