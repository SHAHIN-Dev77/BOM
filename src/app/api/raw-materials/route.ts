import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const rms = await prisma.rawMaterialMaster.findMany({
      orderBy: { itemCode: "asc" },
    });
    return NextResponse.json(rms);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch Raw Materials" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { itemCode, name, uom, rate } = body;

    const rm = await prisma.rawMaterialMaster.upsert({
      where: { itemCode },
      update: { name, uom, rate: parseFloat(rate) || 0 },
      create: { itemCode, name, uom, rate: parseFloat(rate) || 0 },
    });

    return NextResponse.json(rm);
  } catch (error) {
    return NextResponse.json({ error: "Failed to save Raw Material" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { rawMaterials } = body;

    if (!Array.isArray(rawMaterials)) {
      return NextResponse.json({ error: "Invalid data format" }, { status: 400 });
    }

    // Process in a transaction for better performance and consistency
    await prisma.$transaction(
      rawMaterials.map((rm: any) => 
        prisma.rawMaterialMaster.upsert({
          where: { itemCode: rm.itemCode.toString() },
          update: { 
            name: rm.name?.toString() || "", 
            uom: rm.uom?.toString() || "KG",
            rate: parseFloat(rm.rate?.toString()) || 0
          },
          create: { 
            itemCode: rm.itemCode.toString(), 
            name: rm.name?.toString() || "", 
            uom: rm.uom?.toString() || "KG",
            rate: parseFloat(rm.rate?.toString()) || 0
          },
        })
      )
    );

    return NextResponse.json({ success: true, count: rawMaterials.length });
  } catch (error: any) {
    console.error("Bulk Import Error:", error);
    return NextResponse.json({ 
      error: "Failed to bulk import", 
      details: error.message 
    }, { status: 500 });
  }
}
