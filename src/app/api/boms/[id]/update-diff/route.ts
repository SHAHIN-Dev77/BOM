import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import ExcelJS from "exceljs";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const { id } = await params;
    const { 
      newPartIds, 
      modelName, 
      version, 
      series, 
      doorProfile, 
      topPanel 
    }: { 
      newPartIds: string[], 
      modelName?: string, 
      version?: string, 
      series?: string, 
      doorProfile?: string, 
      topPanel?: string 
    } = await req.json();

    // 1. Fetch the current intermediate BOM with its parts
    const bom = await prisma.bomMaster.findUnique({
      where: { id },
      include: { 
        parts: { include: { rawMaterials: true } },
        parentBoms: { 
          where: { category: { in: ["FULL", "MASTER"] } }, 
          select: { id: true, modelName: true, version: true } 
        }
      } as any,
    }) as any;

    if (!bom) {
      return NextResponse.json({ error: "BOM not found" }, { status: 404 });
    }

    const oldPartIds = new Set(bom.parts.map((p: any) => p.id));
    const newPartIdsSet = new Set(newPartIds);

    // 2. Compute diff
    const addedIds = newPartIds.filter((id) => !oldPartIds.has(id));
    const removedIds = bom.parts.filter((p: any) => !newPartIdsSet.has(p.id)).map((p: any) => p.id);
    const unchangedIds = bom.parts.filter((p: any) => newPartIdsSet.has(p.id)).map((p: any) => p.id);

    const affectedFullBoms = bom.parentBoms || [];

    // 4. Fetch full data for added parts (from library)
    const addedParts = await prisma.part.findMany({
      where: { id: { in: addedIds } },
      include: { rawMaterials: true },
    });

    // 5. Update the intermediate BOM
    // Recalculate name based on new convention
    const activeSeries = series || bom.series || "N/A";
    const activeVersion = version || bom.version || "0101";
    const activeDoor = doorProfile ?? bom.doorProfile;
    const activeTop = topPanel ?? bom.topPanel;
    
    let finalModelName = modelName || bom.modelName;

    if (bom.category === "DOOR_PROFILE") {
      finalModelName = `${activeSeries} • ${activeDoor || "N/A"} • v${activeVersion}`;
    } else if (bom.category === "TOP_PANEL") {
      finalModelName = `${activeSeries} • ${activeTop || "N/A"} • v${activeVersion}`;
    } else {
      // For others, we extract the core model name if it was already concatenated, 
      // or use the incoming modelName directly.
      let coreName = modelName || bom.modelName;
      if (coreName.includes(" • ") || coreName.includes(" | ")) {
        coreName = coreName.split(/[|•]/)[1]?.trim() || coreName;
      }
      
      // Aggressively strip version info from coreName
      coreName = coreName.replace(/[\s•|]+v?\d+.*$/i, "").replace(/^v\d+/i, "").trim();

      finalModelName = `${activeSeries} • ${coreName} • v${activeVersion}`;
    }

    await prisma.bomMaster.update({
      where: { id },
      data: { 
        modelName: finalModelName, 
        series: activeSeries,
        version: activeVersion,
        doorProfile: activeDoor,
        topPanel: activeTop,
        updatedById: session?.user?.id || null 
      }
    });

    // Remove parts that were removed
    await prisma.part.deleteMany({ where: { id: { in: removedIds }, bomMasterId: id } });

    // Clone and add new parts
    for (const sourcePart of addedParts) {
      await prisma.part.create({
        data: {
          partName: sourcePart.partName,
          sfgCode: sourcePart.sfgCode || null,
          declaredHead: sourcePart.declaredHead,
          segmentName: sourcePart.segmentName,
          recipeDimension: sourcePart.recipeDimension,
          bomMasterId: id,
          rawMaterials: {
            create: sourcePart.rawMaterials.map((rm) => ({
              sl: rm.sl, qty: rm.qty, consumption: rm.consumption, total: rm.total,
              recipe: rm.recipe, rmConsumptionBom: rm.rmConsumptionBom,
              allowancePercent: rm.allowancePercent, rmConsumptionOracle: rm.rmConsumptionOracle,
              uom: rm.uom, 
              sfgCode: rm.sfgCode || null, 
              itemCode: rm.itemCode || null, 
              rawMaterialName: rm.rawMaterialName,
            })),
          },
        },
      });
    }

    // 6. Propagate to all linked FULL BOMs
    for (const fullBom of affectedFullBoms) {
      // Remove the old parts from this FULL BOM
      await prisma.part.deleteMany({
        where: {
          bomMasterId: fullBom.id,
          partName: { in: bom.parts.filter((p: any) => removedIds.includes(p.id)).map((p: any) => p.partName) },
        },
      });

      // Add new parts to this FULL BOM
      for (const sourcePart of addedParts) {
        await prisma.part.create({
          data: {
            partName: sourcePart.partName,
            sfgCode: sourcePart.sfgCode || null,
            declaredHead: sourcePart.declaredHead,
            segmentName: sourcePart.segmentName,
            recipeDimension: sourcePart.recipeDimension,
            bomMasterId: fullBom.id,
            rawMaterials: {
              create: sourcePart.rawMaterials.map((rm) => ({
                sl: rm.sl, qty: rm.qty, consumption: rm.consumption, total: rm.total,
                recipe: rm.recipe, rmConsumptionBom: rm.rmConsumptionBom,
                allowancePercent: rm.allowancePercent, rmConsumptionOracle: rm.rmConsumptionOracle,
                uom: rm.uom, 
                sfgCode: rm.sfgCode || null, 
                itemCode: rm.itemCode || null, 
                rawMaterialName: rm.rawMaterialName,
              })),
            },
          },
        });
      }
    }

    // 6.5. Update the parent BOM Master metadata
    await prisma.bomMaster.update({
      where: { id },
      data: { updatedById: session?.user?.id || undefined }
    });

    // 7. Generate Excel diff report
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Changes");

    // Title
    sheet.mergeCells("A1:P1");
    const title = sheet.getCell("A1");
    title.value = `Change Report — ${bom.modelName} | v${bom.version} | ${bom.doorProfile} | ${bom.category}`;
    title.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
    title.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(1).height = 28;

    // Affected BOMs row
    if (affectedFullBoms.length > 0) {
      sheet.mergeCells("A2:P2");
      const affCell = sheet.getCell("A2");
      affCell.value = `Affected FULL BOMs: ${affectedFullBoms.map((b: any) => `${b.modelName} v${b.version}`).join(", ")}`;
      affCell.font = { italic: true, size: 10, color: { argb: "FFFF9800" } };
      affCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2D1E00" } };
      affCell.alignment = { horizontal: "left", vertical: "middle" };
      sheet.getRow(2).height = 20;
    }

    // Header
    const headers = [
      "Segment Name", "SL", "Declared Head", "Part Name", "SFG Code",
      "Item Code", "Raw Material Name", "Recipe / Dim.", "QTY",
      "Consumption", "Total", "RM Cons (BOM)", "Allowance %",
      "RM Cons (Oracle)", "UOM", "Remarks"
    ];
    const headerRow = sheet.addRow(headers);
    headerRow.height = 20;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2D6A9F" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFADD8E6" } },
        bottom: { style: "thin", color: { argb: "FFADD8E6" } },
        left: { style: "thin", color: { argb: "FFADD8E6" } },
        right: { style: "thin", color: { argb: "FFADD8E6" } },
      };
    });

    // Helper to add part rows
    let currentRow = affectedFullBoms.length > 0 ? 4 : 3;
    const writePartRows = (parts: any[], remark: string, bgColor: string) => {
      for (const part of parts) {
        const rms = part.rawMaterials?.length ? part.rawMaterials : [{}];
        for (const rm of rms) {
          const r = currentRow;
          const row = sheet.addRow([
            part.segmentName || "",
            Number(rm.sl) || "",
            part.declaredHead || "",
            part.partName || "",
            Number(rm.sfgCode) || rm.sfgCode || "",
            Number(rm.itemCode) || rm.itemCode || "",
            rm.rawMaterialName || "",
            Number(rm.recipe) || rm.recipe || 0,
            Number(rm.qty) || 0,
            Number(rm.consumption) || 0,
            { formula: `I${r}*J${r}` }, // Total
            { formula: `K${r}*IF(H${r}>1, H${r}/100, H${r})` }, // RM Cons (BOM)
            Number(rm.allowancePercent) || 0,
            { formula: `L${r}*(M${r}/100)` }, // RM Cons (Oracle)
            rm.uom || "",
            remark,
          ]);
          row.height = 16;
          row.eachCell((cell, colNum) => {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgColor } };
            const col = Number(cell.col);
            const isNumeric = [2, 5, 6, 8, 9, 10, 11, 12, 13, 14].includes(col);
            if (isNumeric) {
              cell.numFmt = [2, 5, 6].includes(col) ? "0" : "0.0000";
            }

            cell.alignment = { vertical: "middle", wrapText: true, horizontal: isNumeric ? "right" : "left" };
            cell.border = {
              top: { style: "hair", color: { argb: "FFCCCCCC" } },
              bottom: { style: "hair", color: { argb: "FFCCCCCC" } },
              left: { style: "thin", color: { argb: "FFAAAAAA" } },
              right: { style: "thin", color: { argb: "FFAAAAAA" } },
            };
            if (colNum === 16) {
              cell.font = { bold: true };
            }
          });
          currentRow++;
        }
      }
    };

    // Fetch full data for removed parts
    const removedPartsData = bom.parts.filter((p: any) => removedIds.includes(p.id));

    // Unchanged parts
    const unchangedPartsData = bom.parts.filter((p: any) => unchangedIds.includes(p.id));

    writePartRows(unchangedPartsData, "", "FFFFFFFF");
    writePartRows(addedParts, "Added", "FFE8F5E9");
    writePartRows(removedPartsData, "Removed", "FFFCE4EC");

    // Column widths
    const colWidths = [20, 6, 18, 22, 14, 14, 40, 18, 8, 12, 12, 18, 20, 20, 8, 15];
    colWidths.forEach((w, i) => {
      sheet.getColumn(i + 1).width = w;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    // Sanitize filename: remove bullet symbol and spaces for header safety
    const safeFileName = `Changes_${finalModelName}_${activeVersion}_${bom.category}`.replace(/[•|]/g, "-").replace(/\s+/g, "_");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${safeFileName}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Update Diff Error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
