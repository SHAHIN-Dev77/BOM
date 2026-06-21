import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { updates } = body; // Array of { itemCode, rate }

    if (!Array.isArray(updates)) {
      return NextResponse.json({ error: "Invalid data format" }, { status: 400 });
    }

    const results = await prisma.$transaction(
      updates.map((update: any) => 
        prisma.rawMaterialMaster.updateMany({
          where: { itemCode: update.itemCode.toString() },
          data: { 
            rate: parseFloat(update.rate?.toString()) || 0
          },
        })
      )
    );

    const totalUpdated = results.reduce((acc, curr) => acc + curr.count, 0);

    return NextResponse.json({ success: true, count: totalUpdated });
  } catch (error: any) {
    console.error("Bulk Price Update Error:", error);
    return NextResponse.json({ 
      error: "Failed to bulk update prices", 
      details: error.message 
    }, { status: 500 });
  }
}
