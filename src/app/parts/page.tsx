import { prisma } from "@/lib/prisma";
import { Package, Library } from "lucide-react";
import Link from "next/link";
import { auth } from "@/auth";
import PartsClient from "./PartsClient";

export const dynamic = "force-dynamic";

export default async function PartsLibraryPage() {
  const session = await auth();
  const isSuperUser = (session?.user as any)?.role === "SUPERUSER";

  // Step 1: Fetch all library template parts (no BOM association)
  const libraryParts = JSON.parse(JSON.stringify(await prisma.part.findMany({
    where: { bomMasterId: null },
    include: {
      addedBy: true,
      rawMaterials: { 
        include: { rawMaterialMaster: true },
        orderBy: { createdAt: "asc" } 
      },
    },
    orderBy: { createdAt: "asc" },
  })));

  // Step 2: Fetch all BOM-clones (parts with a bomMasterId) to compute usedInBoms
  const bomParts = JSON.parse(JSON.stringify(await prisma.part.findMany({
    where: { bomMasterId: { not: null } },
    include: { bomMaster: true },
  })));

  // Build TWO lookup maps from clones:
  //   primaryMap  — exact key match (partName+partCode+sfgCode+series+version+head)
  //   fallbackMap — loose match (partName+declaredHead+recipeDimension)
  // The fallback handles old clones that were saved before the compose fix
  // and are missing series/partCode, so their exact key differs.
  const primaryMap  = new Map<string, any[]>();
  const fallbackMap = new Map<string, any[]>();

  const addBomToMap = (map: Map<string, any[]>, key: string, bom: any) => {
    if (!map.has(key)) map.set(key, []);
    const list = map.get(key)!;
    if (!list.some((b: any) => b.id === bom.id)) list.push(bom);
  };

  for (const clone of bomParts) {
    if (!clone.bomMaster) continue;
    const bomEntry = {
      id: clone.bomMaster.id,
      modelName: clone.bomMaster.modelName,
      version: clone.bomMaster.version,
      category: clone.bomMaster.category,
    };
    // Primary key — full match
    const pk = `${clone.partName}-${clone.partCode || ''}-${clone.sfgCode || ''}-${clone.series || ''}-${clone.recipeDimension || ''}-${clone.declaredHead || ''}`;
    addBomToMap(primaryMap, pk, bomEntry);
    // Fallback key — just partName + declaredHead + recipeDimension
    const fk = `${clone.partName}-${clone.declaredHead || ''}-${clone.recipeDimension || ''}`;
    addBomToMap(fallbackMap, fk, bomEntry);
  }

  // Step 3: Deduplicate library parts and merge usedInBoms
  const groupedMap = new Map<string, any>();

  for (const part of libraryParts) {
    const key = `${part.partName}-${part.partCode || ''}-${part.sfgCode || ''}-${part.series || ''}-${part.recipeDimension || ''}-${part.declaredHead || ''}`;
    const fk  = `${part.partName}-${part.declaredHead || ''}-${part.recipeDimension || ''}`;

    // Merge primary + fallback BOMs, deduplicated by BOM id
    const primaryBoms  = primaryMap.get(key)  || [];
    const fallbackBoms = fallbackMap.get(fk)  || [];
    const allBomIds    = new Set(primaryBoms.map((b: any) => b.id));
    const mergedBoms   = [
      ...primaryBoms,
      ...fallbackBoms.filter((b: any) => !allBomIds.has(b.id)),
    ];

    if (!groupedMap.has(key)) {
      groupedMap.set(key, {
        ...part,
        allIds: [part.id],
        usedInBoms: mergedBoms,
      });
    } else {
      groupedMap.get(key)!.allIds.push(part.id);
    }
  }

  const parts = Array.from(groupedMap.values());

  return (
    <div className="px-6 py-6 max-w-[1800px] mx-auto h-screen flex flex-col pb-12">
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <Library className="w-8 h-8 text-blue-500" />
            Global Parts Library
          </h1>
          <p className="text-gray-400">View all unique parts in the system and which BOMs they are used in.</p>
        </div>
        <Link href="/parts/new" className="btn-primary flex items-center gap-2">
          <Package className="w-4 h-4" /> Add New Part
        </Link>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl flex-1 flex flex-col min-h-0 relative">
        <div className="px-6 py-4 border-b border-gray-800 bg-gray-800/20 flex items-center justify-between shrink-0">
          <h2 className="font-bold text-white text-lg flex items-center gap-2">
            <Package className="w-5 h-5 text-purple-400" />
            All Parts ({parts.length} unique)
          </h2>
        </div>

        <div className="flex-1 overflow-hidden relative">
          <PartsClient initialParts={parts} isSuperUser={isSuperUser} />
        </div>
      </div>
    </div>
  );
}
