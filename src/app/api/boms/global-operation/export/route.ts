import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import ExcelJS from "exceljs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { operation, targetSfgCode, newSfgCode, affectedBoms } = body;

    if (!operation || !targetSfgCode) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Change Report");

    // Title
    sheet.mergeCells("A1:P1");
    const title = sheet.getCell("A1");
    title.value = `GLOBAL SFG CHANGE REPORT — ${operation} (${targetSfgCode})`;
    title.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
    title.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(1).height = 28;

    // Affected BOMs row
    const masterBomsList = Array.isArray(affectedBoms) ? affectedBoms.join(", ") : "None";
    sheet.mergeCells("A2:P2");
    const affCell = sheet.getCell("A2");
    affCell.value = `Affected Master BOMs: ${masterBomsList}`;
    affCell.font = { italic: true, size: 10, color: { argb: "FFFF9800" } };
    affCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2D1E00" } };
    affCell.alignment = { horizontal: "left", vertical: "middle" };
    sheet.getRow(2).height = 20;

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

    let currentRow = 4;
    const writePartRows = (sfgData: any, remark: string, bgColor: string) => {
      if (!sfgData) return;
      const partName = sfgData.recipeName;
      const declaredHead = "SFG";
      const segmentName = sfgData.series || "";
      const rms = sfgData.items?.length ? sfgData.items : [{}];

      for (const rm of rms) {
        const r = currentRow;
        const row = sheet.addRow([
          segmentName,
          "", // SL
          declaredHead,
          partName,
          Number(sfgData.sfgCode) || sfgData.sfgCode || "",
          Number(rm.itemCode) || rm.itemCode || "",
          rm.rawMaterialName || "",
          Number(rm.recipe) || rm.recipe || 0,
          1, // default QTY
          1, // default Consumption
          { formula: `I${r}*J${r}` }, // Total
          { formula: `K${r}*IF(H${r}>1, H${r}/100, H${r})` }, // RM Cons (BOM)
          Number(rm.allowance) || 0,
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
    };

    // Fetch SFG Master Data
    const oldSfg = await prisma.sfg.findUnique({ where: { sfgCode: targetSfgCode }, include: { items: true } });
    writePartRows(oldSfg, "Removed", "FFFCE4EC");

    if (operation === "REPLACE" && newSfgCode) {
      const newSfg = await prisma.sfg.findUnique({ where: { sfgCode: newSfgCode }, include: { items: true } });
      writePartRows(newSfg, "Added", "FFE8F5E9");
    }

    // Column widths
    const colWidths = [20, 6, 18, 22, 14, 14, 40, 18, 8, 12, 12, 18, 20, 20, 8, 15];
    colWidths.forEach((w, i) => {
      sheet.getColumn(i + 1).width = w;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Change_Report_${targetSfgCode}.xlsx"`,
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
