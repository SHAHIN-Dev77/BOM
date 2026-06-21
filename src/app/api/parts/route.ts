import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

// GET all parts (optionally filter by bomMasterId)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const bomMasterId = searchParams.get("bomMasterId");

    const parts = await prisma.part.findMany({
      // If no bomMasterId filter is given, return only library template parts
      // (bomMasterId: null). BOM-specific clones are excluded from the picker
      // to prevent duplicates in the Sub-BOM / Full-BOM builders.
      where: bomMasterId ? { bomMasterId } : { bomMasterId: null },
      include: { 
        rawMaterials: { orderBy: { createdAt: "asc" } },
        bomMaster: true,
        addedBy: true,
      } as any,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(parts);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch parts" }, { status: 500 });
  }
}

// POST create a new part with raw materials
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { bomMasterId, declaredHead, partName, partCode, series, segmentName, recipeDimension, rawMaterials, sfgCode } = body;

    if (!declaredHead || !partName) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const session = await auth();
    const userId = session?.user?.id as string | undefined;

    // Ensure series exists in SeriesMaster
    if (series) {
      await prisma.seriesMaster.upsert({
        where: { name: series },
        update: {},
        create: { name: series },
      });
    }

    // Auto-generate partCode if not provided
    let activePartCode = partCode;
    if (!activePartCode) {
      const lastPart = await prisma.part.findFirst({
        where: { partCode: { startsWith: "P" } },
        orderBy: { partCode: "desc" },
      });
      let nextNum = 1;
      if (lastPart?.partCode) {
        const match = lastPart.partCode.match(/P(\d+)/);
        if (match) nextNum = parseInt(match[1]) + 1;
      }
      activePartCode = `P${nextNum.toString().padStart(4, "0")}`;
    }

    // Uniqueness check: partName + recipeDimension + activePartCode
    const existingPart = await prisma.part.findFirst({
      where: {
        partName,
        recipeDimension: recipeDimension || null,
        partCode: activePartCode,
      },
    });

    if (existingPart) {
      return NextResponse.json(
        { error: `A part with Name: "${partName}", Version: "${recipeDimension}", and Code: "${activePartCode}" already exists.` },
        { status: 400 }
      );
    }

    const part = await prisma.part.create({
      data: {
        bomMasterId: bomMasterId || null,
        declaredHead,
        partName,
        partCode: activePartCode,
        series: series || null,
        segmentName: segmentName || null,
        recipeDimension: recipeDimension || null,
        sfgCode: sfgCode || null,
        addedById: userId || null,
        rawMaterials: {
          create: (rawMaterials || []).map((rm: any) => {
            const qty = parseFloat(rm.qty);
            const cons = parseFloat(rm.consumption);
            const recipe = parseFloat(rm.recipe);
            const rmBom = parseFloat(rm.rmConsumptionBom);
            const allow = parseFloat(rm.allowancePercent);
            const rmOra = parseFloat(rm.rmConsumptionOracle);

            return {
              sl: rm.sl,
              qty: !isNaN(qty) ? qty : null,
              consumption: !isNaN(cons) ? cons : null,
              total: (!isNaN(qty) && !isNaN(cons)) ? qty * cons : null,
              recipe: !isNaN(recipe) ? recipe : null,
              rmConsumptionBom: !isNaN(rmBom) ? rmBom : null,
              allowancePercent: !isNaN(allow) ? allow : null,
              rmConsumptionOracle: !isNaN(rmOra) ? rmOra : null,
              uom: rm.uom,
              sfg: rm.sfgCode ? { connect: { sfgCode: rm.sfgCode } } : undefined,
              rawMaterialMaster: rm.itemCode ? { connect: { itemCode: rm.itemCode } } : undefined,
              rawMaterialName: rm.rawMaterialName,
            };
          }),
        },
      },
      include: { rawMaterials: true },
    });

    // Update parent BOM metadata if this part belongs to one
    if (bomMasterId) {
      await prisma.bomMaster.update({
        where: { id: bomMasterId },
        data: { updatedBy: userId ? { connect: { id: userId } } : { disconnect: true } }
      });
    }

    return NextResponse.json(part, { status: 201 });
  } catch (error: any) {
    console.error("Part Creation Detailed Error:", error);
    return NextResponse.json({ 
      error: "Failed to create part", 
      details: error.message || String(error) 
    }, { status: 500 });
  }
}
