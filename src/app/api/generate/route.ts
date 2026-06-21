import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import ExcelJS from "exceljs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { modelName, version, doorProfile, series, topPanel, category } = body;

    if (!modelName || !version) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const CATEGORY_MAP: Record<string, string[]> = {
      Cooling: ["Thermoforming", "Foaming", "Chemical Processing", "Store-Glue"],
      Electrical: ["SFG", "SFG Chemical Processing", "Store-RM", "Store-Tape"],
      Structural: ["Injection part", "Fastener", "Extrusion", "SFG Extrusion", "Paint & Coating", "Packaging", "Sticker"],
    };

    // 1. Try to find an explicit versioned BOM for this category
    const searchCategory = category ? category.toUpperCase() : "MASTER";
    const foundBom = await prisma.bomMaster.findFirst({
      where: { modelName, version, doorProfile: doorProfile || null, series: series || null, topPanel: topPanel || null, category: searchCategory },
    });

    let bom: any = null;
    if (foundBom) {
      const { getBomWithResolvedParts } = await import("@/lib/bom-utils");
      bom = await getBomWithResolvedParts(foundBom.id);
    }

    // 2. Fallback: Filter a MASTER BOM if no explicit category BOM exists
    if (!bom) {
      const allowedHeads = category && CATEGORY_MAP[category] ? CATEGORY_MAP[category] : null;
      const masterBom = await prisma.bomMaster.findFirst({
        where: { modelName, version, doorProfile: doorProfile || null, series: series || null, topPanel: topPanel || null, category: "MASTER" },
      });

      if (masterBom) {
        const { getBomWithResolvedParts } = await import("@/lib/bom-utils");
        const resolved = await getBomWithResolvedParts(masterBom.id);
        if (resolved) {
          bom = {
            ...resolved,
            parts: allowedHeads 
              ? resolved.parts.filter((p: any) => allowedHeads.includes(p.declaredHead))
              : resolved.parts
          };
        }
      }
    }

    if (!bom) {
      return NextResponse.json({ error: "BOM not found" }, { status: 404 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "BOM Software";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("BOM", {
      pageSetup: { paperSize: 9, orientation: "landscape" },
    });

    // --- Title Row ---
    sheet.mergeCells("A1:O1");
    const titleCell = sheet.getCell("A1");
    let identityString = series ? `Series: ${series}` : `Door Profile: ${doorProfile || "N/A"}`;
    if (topPanel) identityString += ` | Top Panel: ${topPanel}`;
    titleCell.value = `${category || "MASTER"} BILL OF MATERIALS — ${modelName} | Version: ${version} | ${identityString}`;
    titleCell.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(1).height = 30;

    // --- Header Row ---
    const headers = [
      "Segment Name", "SL", "Declared Head", "Part Name", "SFG Code",
      "Item Code", "Raw Material Name with Specification", "Recipe/Dimension",
      "QTY", "Consumption", "Total", "RM Consumption (BOM)",
      "(Consumption+Allowance) %", "RM Consumption (Oracle)", "UOM",
    ];

    const headerRow = sheet.addRow(headers);
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2D6A9F" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FFADD8E6" } },
        bottom: { style: "thin", color: { argb: "FFADD8E6" } },
        left: { style: "thin", color: { argb: "FFADD8E6" } },
        right: { style: "thin", color: { argb: "FFADD8E6" } },
      };
    });

    const headColors: Record<string, string> = {
      thermoforming: "FFDBF3FF",
      injection: "FFFFFACD",
      sfg: "FFE6FFE6",
      fastener: "FFFFE6E6",
    };

    let rowIndex = 3;
    for (const part of bom.parts) {
      const bgColor = headColors[part.declaredHead.toLowerCase()] || "FFFFFFFF";

      for (const rm of part.rawMaterials) {
        const r = rowIndex;
        const row = sheet.addRow([
          part.segmentName || "",
          Number(rm.sl) || "",
          part.declaredHead,
          part.partName,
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
        ]);
        row.height = 18;
        row.eachCell((cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgColor } };
          const col = Number(cell.col);
          const isNumeric = [2, 5, 6, 8, 9, 10, 11, 12, 13, 14].includes(col);
          
          if (isNumeric) {
            cell.numFmt = col === 2 || col === 5 || col === 6 ? "0" : "0.0000";
          }
          
          cell.alignment = {
            vertical: "middle",
            wrapText: true,
            horizontal: isNumeric ? "right" : "left"
          };
          cell.border = {
            top: { style: "hair", color: { argb: "FFCCCCCC" } },
            bottom: { style: "hair", color: { argb: "FFCCCCCC" } },
            left: { style: "thin", color: { argb: "FFAAAAAA" } },
            right: { style: "thin", color: { argb: "FFAAAAAA" } },
          };
        });
        rowIndex++;
      }
    }

    // Column widths
    const colWidths = [20, 6, 18, 22, 14, 14, 40, 18, 8, 12, 12, 18, 20, 20, 8];
    colWidths.forEach((w, i) => {
      sheet.getColumn(i + 1).width = w;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const fileName = `BOM_${modelName}_${version}_${doorProfile}.xlsx`.replace(/\s+/g, "_");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to generate Excel" }, { status: 500 });
  }
}
