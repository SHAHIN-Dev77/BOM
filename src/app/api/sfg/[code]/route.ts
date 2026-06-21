import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const sfg = await prisma.sfg.findUnique({
      where: { sfgCode: code },
      include: { items: true },
    });

    if (!sfg) {
      return NextResponse.json({ error: "SFG not found" }, { status: 404 });
    }

    return NextResponse.json(sfg);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch SFG" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const userId = session.user.id;

  try {
    const { code } = await params;
    const body = await req.json();
    const { recipeName, series, version, items } = body;

    if (!recipeName || !Array.isArray(items)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // 1. Duplicate Recipe Check (ignore self)
    const allSfgs = await prisma.sfg.findMany({
      where: { sfgCode: { not: code } },
      include: { items: true }
    });

    const incomingRecipe = items.map(it => ({ itemCode: it.itemCode, recipe: parseFloat(it.recipe) || 0 }))
      .sort((a, b) => a.itemCode.localeCompare(b.itemCode));

    for (const existing of allSfgs) {
      if (existing.items.length !== incomingRecipe.length) continue;
      const existingRecipeSorted = existing.items.map(it => ({ itemCode: it.itemCode, recipe: it.recipe }))
        .sort((a, b) => a.itemCode.localeCompare(b.itemCode));

      const isIdentical = incomingRecipe.every((item, idx) => 
        item.itemCode === existingRecipeSorted[idx].itemCode && 
        Math.abs(item.recipe - existingRecipeSorted[idx].recipe) < 0.0001
      );

      if (isIdentical) {
        return NextResponse.json({ 
          error: `Duplicate Recipe! This recipe already exists under SFG Code: "${existing.sfgCode}"` 
        }, { status: 400 });
      }
    }

    // 2. Perform Update in Transaction
    const updatedSfg = await prisma.$transaction(async (tx) => {
      // 2.1 Ensure all RawMaterialMaster records exist first
      for (const item of items) {
        if (item.itemCode) {
          await tx.rawMaterialMaster.upsert({
            where: { itemCode: item.itemCode },
            update: { 
              name: item.rawMaterialName || "Unknown Material", 
              uom: item.uom || "KG" 
            },
            create: { 
              itemCode: item.itemCode, 
              name: item.rawMaterialName || "Unknown Material", 
              uom: item.uom || "KG" 
            },
          });
        }
      }

      // Clear existing items
      await tx.sfgItem.deleteMany({
        where: { sfg: { sfgCode: code } }
      });

      // Update main SFG and create new items
      const sfg = await tx.sfg.update({
        where: { sfgCode: code },
        data: {
          recipeName,
          series,
          version,
          updatedById: userId,
          items: {
            create: items.map((item: any) => ({
              itemCode: item.itemCode,
              rawMaterialName: item.rawMaterialName || "",
              uom: item.uom || "KG",
              recipe: parseFloat(item.recipe) || 0,
              allowance: parseFloat(item.allowance) || 100,
            })),
          }
        },
        include: { items: true }
      });

      // Find all parts linked to this SFG
      const parts = await tx.part.findMany({
        where: { sfgCode: code },
        include: { rawMaterials: true }
      });

      for (const part of parts) {
        // Extract global qty and consumption from existing rawMaterials
        let globalQty = 1;
        let globalConsumption = 1;
        if (part.rawMaterials.length > 0) {
          const firstWithQty = part.rawMaterials.find(r => r.qty !== null);
          const firstWithCons = part.rawMaterials.find(r => r.consumption !== null);
          globalQty = firstWithQty?.qty ?? 1;
          globalConsumption = firstWithCons?.consumption ?? 1;
        }

        // Delete all raw materials for this part
        await tx.rawMaterial.deleteMany({
          where: { partId: part.id }
        });

        // Re-create raw materials matching the new SFG items
        const newRawMaterials = items.map((item: any, idx: number) => {
          const qty = globalQty;
          const cons = globalConsumption;
          const total = qty * cons;
          const recipe = parseFloat(item.recipe) || 0;
          const rmConsumptionBom = (total * recipe) / 100;
          const allowancePercent = parseFloat(item.allowance) || 100;
          const rmConsumptionOracle = rmConsumptionBom * (allowancePercent / 100);

          return {
            sl: (idx + 1).toString(),
            qty,
            consumption: cons,
            total,
            recipe,
            rmConsumptionBom,
            allowancePercent,
            rmConsumptionOracle,
            uom: item.uom || "KG",
            sfgCode: code,
            itemCode: item.itemCode,
            rawMaterialName: item.rawMaterialName || "",
            partId: part.id
          };
        });

        if (newRawMaterials.length > 0) {
          await tx.rawMaterial.createMany({
            data: newRawMaterials
          });
        }

        // Update the Part details to match the new recipeName and version/recipeDimension
        await tx.part.update({
          where: { id: part.id },
          data: {
            partName: recipeName,
            recipeDimension: version,
            series: series || null,
            updatedAt: new Date()
          }
        });

        // Touch the parent BOM to update its updatedAt timestamp and trigger revalidation
        if (part.bomMasterId) {
          await tx.bomMaster.update({
            where: { id: part.bomMasterId },
            data: { updatedAt: new Date() }
          });
        }
      }

      return sfg;
    });

    return NextResponse.json(updatedSfg);
  } catch (error: any) {
    console.error("SFG Update Error:", error);
    return NextResponse.json({ error: "Failed to update SFG", details: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const session = await auth();

  if (!session?.user || (session.user as any).role !== "SUPERUSER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { code } = await params;
    await prisma.sfg.delete({
      where: { sfgCode: code },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to delete SFG" }, { status: 500 });
  }
}
