import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    const body = await req.json();
    const { sfgs } = body;

    if (!Array.isArray(sfgs)) {
      return NextResponse.json({ error: "Invalid data format" }, { status: 400 });
    }

    // 1. Fetch all existing SFGs for validation
    const existingSfgs = await prisma.sfg.findMany({ include: { items: true } });

    // 2. Pre-process incoming recipes for comparison
    const validateRecipe = (items: any[]) => {
      return items.map(it => ({ itemCode: it.itemCode, recipe: parseFloat(it.recipe?.toString()) || 0 }))
        .sort((a, b) => a.itemCode.localeCompare(b.itemCode));
    };

    for (const incoming of sfgs) {
      const incomingSorted = validateRecipe(incoming.items);

      for (const existing of existingSfgs) {
        // Skip if same code (it's an overwrite)
        if (existing.sfgCode === incoming.sfgCode) continue;
        if (existing.items.length !== incomingSorted.length) continue;

        const existingSorted = existing.items.map(it => ({ itemCode: it.itemCode, recipe: it.recipe }))
          .sort((a, b) => a.itemCode.localeCompare(b.itemCode));

        const isIdentical = incomingSorted.every((item, idx) => 
          item.itemCode === existingSorted[idx].itemCode && 
          Math.abs(item.recipe - existingSorted[idx].recipe) < 0.0001
        );

        if (isIdentical) {
          return NextResponse.json({ 
            error: `Bulk Import Failed: Duplicate Recipe detected for SFG "${incoming.sfgCode}". This exact recipe already exists under code "${existing.sfgCode}".` 
          }, { status: 400 });
        }
      }
    }

    // 3. Use a transaction to ensure all or nothing
    await prisma.$transaction(async (tx) => {
      for (const sfg of sfgs) {
        // Delete if exists
        await tx.sfg.deleteMany({
          where: { sfgCode: sfg.sfgCode }
        });

        // Ensure series exists in SeriesMaster
        if (sfg.series) {
          await tx.seriesMaster.upsert({
            where: { name: sfg.series.toString() },
            update: {},
            create: { name: sfg.series.toString() },
          });
        }

        // Ensure category exists in SfgCategoryMaster
        if (sfg.category) {
          await tx.sfgCategoryMaster.upsert({
            where: { name: sfg.category.toString() },
            update: {},
            create: { name: sfg.category.toString() },
          });
        }

        // Ensure all RawMaterialMaster entries exist
        for (const item of sfg.items) {
          if (item.itemCode) {
            await tx.rawMaterialMaster.upsert({
              where: { itemCode: item.itemCode },
              update: { name: item.rawMaterialName || "Unknown", uom: item.uom || "KG" },
              create: {
                itemCode: item.itemCode,
                name: item.rawMaterialName || "Unknown",
                uom: item.uom || "KG",
              }
            });
          }
        }

        // Create new
        await tx.sfg.create({
          data: {
            sfgCode: sfg.sfgCode,
            recipeName: sfg.recipeName,
            seriesMaster: sfg.series ? { connect: { name: sfg.series.toString() } } : undefined,
            categoryMaster: sfg.category ? { connect: { name: sfg.category.toString() } } : undefined,
            version: sfg.version?.toString(),
            updatedBy: session?.user?.id ? { connect: { id: session.user.id } } : undefined,
            items: {
              create: sfg.items.map((item: any) => ({
                rawMaterialMaster: { connect: { itemCode: item.itemCode } },
                rawMaterialName: item.rawMaterialName || "",
                uom: item.uom || "KG",
                recipe: parseFloat(item.recipe) || 0,
                allowance: parseFloat(item.allowance) || 100,
              })),
            },
          }
        });
      }
    });

    return NextResponse.json({ success: true, count: sfgs.length });
  } catch (error: any) {
    console.error("SFG Bulk Import Error:", error);
    return NextResponse.json({ 
      error: "Failed to bulk import SFGs", 
      details: error.message 
    }, { status: 500 });
  }
}

