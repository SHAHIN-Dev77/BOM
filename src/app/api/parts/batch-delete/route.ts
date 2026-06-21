import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session || (session.user as any)?.role !== "SUPERUSER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { ids } = await req.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "Invalid IDs" }, { status: 400 });
    }

    // 1. Identify which parts are linked to Master BOMs (Restricted)
    const allParts = await prisma.part.findMany({
      where: { id: { in: ids } },
      select: { id: true, partName: true, bomMasterId: true }
    });

    const linkedParts = allParts.filter(p => p.bomMasterId !== null);
    const linkedIds = new Set(linkedParts.map(p => p.id));
    const idsToDelete = ids.filter(id => !linkedIds.has(id));

    console.log(`[Batch Delete] Requested: ${ids.length}, Linked/Skipped: ${linkedIds.size}`);

    if (idsToDelete.length === 0) {
      return NextResponse.json({ 
        success: false, 
        message: "None of the selected parts could be deleted because they are all currently used in Master BOMs.",
        skippedCount: linkedIds.size
      });
    }

    try {
      const result = await prisma.part.deleteMany({
        where: {
          id: { in: idsToDelete }
        }
      });

      return NextResponse.json({ 
        success: true, 
        count: result.count,
        skippedCount: linkedIds.size,
        message: `Successfully deleted ${result.count} parts.${linkedIds.size > 0 ? ` ${linkedIds.size} parts were skipped as they are part of existing Master BOMs.` : ""}`
      });
    } catch (err: any) {
      console.error("Prisma DeleteMany Error:", err);
      // If deleteMany fails, it's likely a relation we didn't catch
      return NextResponse.json({ 
        error: "Database constraint prevented deletion", 
        details: err.message,
        hint: "Some parts might be referenced by other sub-assemblies or records."
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error("Batch delete error:", error);
    return NextResponse.json({ error: "Failed to delete parts", details: error.message }, { status: 500 });
  }
}
