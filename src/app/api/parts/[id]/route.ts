import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const part = await prisma.part.findUnique({
      where: { id },
      include: {
        rawMaterials: { orderBy: { createdAt: "asc" } },
        addedBy: true,
      },
    });

    if (!part) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    return NextResponse.json(part);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch part" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();

  if (!session?.user || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const { declaredHead, partName, partCode, series, segmentName, recipeDimension, rawMaterials, sfgCode } = body;

    const result = await prisma.$transaction(async (tx) => {
      // 1. Update the Part
      const part = await tx.part.update({
        where: { id },
        data: {
          declaredHead,
          partName,
          partCode: partCode || null,
          series: series || null,
          segmentName,
          recipeDimension,
          sfgCode: sfgCode || null,
        } as any,
      });

      // 2. Delete existing RawMaterials for this part
      await tx.rawMaterial.deleteMany({
        where: { partId: id },
      });

      // 3. Create new RawMaterials
      if (Array.isArray(rawMaterials)) {
        for (const rm of rawMaterials) {
          await tx.rawMaterial.create({
            data: {
              part: { connect: { id: part.id } },
              rawMaterialMaster: rm.itemCode ? { connect: { itemCode: rm.itemCode } } : undefined,
              rawMaterialName: rm.rawMaterialName,
              uom: rm.uom,
              qty: parseFloat(rm.qty) || null,
              consumption: parseFloat(rm.consumption) || null,
              total: parseFloat(rm.total) || null,
              recipe: parseFloat(rm.recipe) || null,
              rmConsumptionBom: parseFloat(rm.rmConsumptionBom) || null,
              allowancePercent: parseFloat(rm.allowancePercent) || null,
              rmConsumptionOracle: parseFloat(rm.rmConsumptionOracle) || null,
              sfg: rm.sfgCode ? { connect: { sfgCode: rm.sfgCode } } : undefined,
            },
          });
        }
      }

      return part;
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Part Update Error:", error);
    return NextResponse.json({ error: "Failed to update part", details: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();

  if (!session?.user || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { id } = await params;
    
    // Get the bomMasterId before deleting
    const part = await prisma.part.findUnique({
      where: { id },
      select: { bomMasterId: true }
    });

    if (!part) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    if (part.bomMasterId) {
      return NextResponse.json({ 
        error: "Cannot delete this part because it is currently linked to an active Master BOM. Please remove it from the BOM first." 
      }, { status: 400 });
    }

    await prisma.part.delete({ where: { id } });

    // Update parent BOM metadata
    if (part?.bomMasterId) {
      await prisma.bomMaster.update({
        where: { id: part.bomMasterId },
        data: { updatedById: session?.user?.id || undefined }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to delete part" }, { status: 500 });
  }
}
