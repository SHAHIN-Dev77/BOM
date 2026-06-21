import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: Request) {
  const session = await auth();

  if (!session?.user || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { itemCodes } = await req.json();

    if (!Array.isArray(itemCodes) || itemCodes.length === 0) {
      return NextResponse.json({ error: "Invalid item codes" }, { status: 400 });
    }

    // Attempt to delete. Note: Prisma deleteMany doesn't return which ones failed 
    // due to foreign key constraints, it just throws if any fail in a transaction.
    // However, we want to skip those used in SFGItems.
    
    // 1. Identify which ones are being used in SFG Items (Restrict constraint)
    const usedInSfg = await prisma.sfgItem.findMany({
      where: { itemCode: { in: itemCodes } },
      select: { itemCode: true }
    });
    
    const usedCodes = new Set(usedInSfg.map(i => i.itemCode));
    const codesToDelete = itemCodes.filter(code => !usedCodes.has(code));

    if (codesToDelete.length === 0) {
      return NextResponse.json({ 
        success: false, 
        message: "No materials could be deleted as they are all currently used in SFG recipes.",
        skippedCount: usedCodes.size
      });
    }

    const result = await prisma.rawMaterialMaster.deleteMany({
      where: { itemCode: { in: codesToDelete } }
    });

    return NextResponse.json({ 
      success: true, 
      count: result.count,
      skippedCount: usedCodes.size
    });
  } catch (error: any) {
    console.error("Batch Delete Error:", error);
    return NextResponse.json({ error: "Failed to delete materials", details: error.message }, { status: 500 });
  }
}
