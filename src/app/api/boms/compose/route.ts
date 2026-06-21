import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const body = await req.json();
    const {
      modelName,
      version,
      doorProfile,
      series,
      topPanel,
      category,
      partIds,
      parts,
      childBomIds, // New array of all selected sub-BOM IDs
    } = body;

    const resolvedPartIds: string[] = partIds || (parts ? parts.map((p: any) => p.id || p) : []);
    const resolvedParts: { id: string; segmentName?: string }[] = parts || (partIds ? partIds.map((id: string) => ({ id })) : []);

    if (!modelName || !version || !category) {
      return NextResponse.json({ error: "Missing required fields (modelName, version, category)" }, { status: 400 });
    }

    // 1. Ensure series exists in SeriesMaster
    if (series) {
      await prisma.seriesMaster.upsert({
        where: { name: series },
        update: {},
        create: { name: series },
      });
    }

    // 2. Create or find the target BOM Master
    const bomMaster = await prisma.bomMaster.upsert({
      where: { master_identity: { modelName, version, doorProfile: doorProfile ?? "", series: series ?? "", topPanel: topPanel ?? "", category } } as any,
      update: {
        childBoms: {
          set: (childBomIds || []).map((id: string) => ({ id })),
        },
        updatedById: session?.user?.id || undefined,
      } as any,
      create: {
        modelName, version, doorProfile: doorProfile ?? "", series: series ?? "", topPanel: topPanel ?? "", category,
        childBoms: {
          connect: (childBomIds || []).map((id: string) => ({ id })),
        },
        updatedById: session?.user?.id || null,
      } as any,
    });

    // 2. Identify parts that are NOT in the selected sub-BOMs (these are "individual" parts)
    const subBomPartIds = new Set<string>();
    const subBomIds = (childBomIds || []) as string[];
    
    if (subBomIds.length > 0) {
      const subBoms = await prisma.bomMaster.findMany({
        where: { id: { in: subBomIds } },
        select: { parts: { select: { id: true } } }
      });
      subBoms.forEach(sb => sb.parts.forEach(p => subBomPartIds.add(p.id)));
    }

    // 3. Only clone parts that are NOT already part of the sub-BOMs
    const individualParts = resolvedParts.filter(p => !subBomPartIds.has(p.id));

    for (const partItem of individualParts) {
      const { id, segmentName } = typeof partItem === "string" ? { id: partItem, segmentName: undefined } : partItem;
      
      // 1. Try to find it in Part Library
      let sourcePart = await prisma.part.findUnique({
        where: { id },
        include: { rawMaterials: true },
      });

      let rawMaterialsData: any[] = [];
      let partMeta = null;

      if (sourcePart) {
        partMeta = {
          partName: sourcePart.partName,
          declaredHead: sourcePart.declaredHead,
          recipeDimension: sourcePart.recipeDimension,
          sfgCode: sourcePart.sfgCode || null,
          segmentName: segmentName || sourcePart.segmentName,
          partCode: sourcePart.partCode,
          series: sourcePart.series,
        };
        rawMaterialsData = sourcePart.rawMaterials.map(rm => ({
          sl: rm.sl,
          qty: rm.qty,
          consumption: rm.consumption,
          total: rm.total,
          recipe: rm.recipe,
          rmConsumptionBom: rm.rmConsumptionBom,
          allowancePercent: rm.allowancePercent,
          rmConsumptionOracle: rm.rmConsumptionOracle,
          uom: rm.uom,
          sfgCode: rm.sfgCode || null,
          itemCode: rm.itemCode || null,
          rawMaterialName: rm.rawMaterialName,
        }));
      } else {
        // 2. Try to find it in SFG Library
        const sourceSfg = await prisma.sfg.findUnique({
          where: { id },
          include: { items: true },
        });

        if (sourceSfg) {
          partMeta = {
            partName: sourceSfg.recipeName,
            declaredHead: "SFG",
            sfgCode: sourceSfg.sfgCode || null,
            recipeDimension: sourceSfg.version || "",
            segmentName: segmentName || sourceSfg.series || "N/A",
            series: sourceSfg.series || null,
          };
          rawMaterialsData = sourceSfg.items.map(item => ({
            rawMaterialName: item.rawMaterialName,
            itemCode: item.itemCode || null,
            uom: item.uom,
            recipe: item.recipe,
            allowancePercent: item.allowance,
            // Default other fields for SFG-sourced parts
            qty: 1,
            consumption: 1,
            total: 1,
            rmConsumptionBom: item.recipe,
            rmConsumptionOracle: (item.recipe * (item.allowance / 100)),
          }));
        }
      }

      if (!partMeta) continue;

      await prisma.part.create({
        data: {
          ...partMeta,
          bomMasterId: bomMaster.id,
          rawMaterials: {
            create: rawMaterialsData,
          },
        },
      });
    }

    return NextResponse.json(bomMaster, { status: 201 });
  } catch (error) {
    console.error("Compose BOM Error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}

