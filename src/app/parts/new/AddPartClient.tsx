"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Trash2, Save, ArrowLeft, Calculator, FileUp, Download, Search } from "lucide-react";
import ExcelJS from "exceljs";
import { toast } from "react-hot-toast";

const DECLARED_HEADS = [
  "Thermoforming",
  "Sticker",
  "Injection part",
  "SFG",
  "SFG Chemical Processing",
  "Fastener",
  "Store-RM",
  "Store-Glue",
  "Store-Tape",
  "Foaming",
  "Extrusion",
  "Paint & Coating",
  "Packaging",
  "Chemical Processing",
  "SFG Extrusion",
  "Cooling BOM",
  "Electrical BOM",
  "Store-Chemicals",
  "SFG Assembly"
];

const HEAD_COLORS: Record<string, string> = {
  thermoforming: "border-orange-500/40 bg-orange-900/10",
  sticker: "border-gray-500/40 bg-gray-900/10",
  "injection part": "border-cyan-500/40 bg-cyan-900/10",
  sfg: "border-gray-500/40 bg-gray-900/10",
  "sfg chemical processing": "border-gray-500/40 bg-gray-900/10",
  fastener: "border-gray-500/40 bg-gray-900/10",
  "store-rm": "border-gray-600/40 bg-gray-800/10",
  "store-glue": "border-gray-500/40 bg-gray-900/10",
  "store-tape": "border-gray-500/40 bg-gray-900/10",
  foaming: "border-cyan-500/40 bg-cyan-900/10",
  extrusion: "border-orange-500/40 bg-orange-900/10",
  "paint & coating": "border-gray-500/40 bg-gray-900/10",
  packaging: "border-gray-500/40 bg-gray-900/10",
  "chemical processing": "border-gray-500/40 bg-gray-900/10",
  "sfg extrusion": "border-gray-500/40 bg-gray-900/10",
  "cooling bom": "border-blue-500/40 bg-blue-900/10",
  "electrical bom": "border-yellow-500/40 bg-yellow-900/10",
  "store-chemicals": "border-purple-500/40 bg-purple-900/10",
  "sfg assembly": "border-emerald-500/40 bg-emerald-900/10",
};

const UOM_OPTIONS = ["KG", "PCS", "ROL", "SQM", "FT", "MTR", "CUM", "COL"];
const SEGMENT_OPTIONS = [
  "Cabinet Pre Assembly-Cabinet",
  "Cabinet Pre Assembly-Reinforce",
  "Cabinet Pre Assembly-Side Panel",
  "Cabinet Pre Assembly",
  "Cabinet Pre Assembly-Back Panel",
  "Cabinet Foaming",
  "Body Stand",
  "Cabinet Post Assembly-Compressor Housing",
  "Cabinet Post Assembly-Hinge",
  "Cabinet Post Assembly-Lock",
  "Cabinet Post Assembly-PC",
  "Cabinet Post Assembly-FC",
  "Upper Door Assembly",
  "Lower Door Assembly",
  "Upper Decorative Part",
  "Lower Decorative Part",
  "Sticker",
  "Packaging",
  "Cooling BOM",
  "Electrical BOM"
];

// Removed hardcoded SERIES_OPTIONS

type RawMaterialRow = {
  id: string;
  rawMaterialName: string;
  itemCode: string;
  sfgCode: string;
  uom: string;
  qty: string;
  consumption: string;
  total: string;
  recipe: string;
  rmConsumptionBom: string;
  allowancePercent: string;
  rmConsumptionOracle: string;
};

const emptyRow = (): RawMaterialRow => ({
  id: Math.random().toString(36).slice(2),
  rawMaterialName: "",
  itemCode: "",
  sfgCode: "",
  uom: UOM_OPTIONS[0],
  qty: "",
  consumption: "",
  total: "",
  recipe: "",
  rmConsumptionBom: "",
  allowancePercent: "",
  rmConsumptionOracle: "",
});

export default function AddPartPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [version, setVersion] = useState(searchParams.get("version") || "");
  const [declaredHead, setDeclaredHead] = useState(DECLARED_HEADS[0]);
  const [partName, setPartName] = useState("");
  const [partCode, setPartCode] = useState("");
  const [series, setSeries] = useState("");
  const [segmentName, setSegmentName] = useState(SEGMENT_OPTIONS[0]);
  const [sfgCodeLookup, setSfgCodeLookup] = useState(searchParams.get("sfgCode") || "");
  const [sfgName, setSfgName] = useState("");
  const [rows, setRows] = useState<RawMaterialRow[]>([emptyRow(), emptyRow(), emptyRow()]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [globalQty, setGlobalQty] = useState("1");
  const [globalConsumption, setGlobalConsumption] = useState("1");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [seriesOptions, setSeriesOptions] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/series")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const names = data.map((s: any) => s.name);
          setSeriesOptions(names);
        }
      })
      .catch(err => console.error("Failed to load series options", err));

    const fetchNextPartCode = async () => {
      try {
        const res = await fetch("/api/parts/generate-code", { cache: "no-store" });
        const data = await res.json();
        if (data.code) setPartCode(data.code);
      } catch (e) {
        console.error("Failed to fetch next part code", e);
      }
    };
    fetchNextPartCode();
  }, []);

  useEffect(() => {
    if (searchParams.get("sfgCode")) {
      handleSfgLookup();
    }
  }, []); // Run once on mount

  const handleSfgLookup = async () => {
    if (!sfgCodeLookup.trim()) return;
    setLookupLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/sfg/${sfgCodeLookup}`);
      if (!res.ok) throw new Error("SFG Code not found");
      const sfg = await res.json();

      // Update basic details if available
      if (sfg.recipeName) setSfgName(sfg.recipeName);
      if (sfg.series) setSeries(sfg.series);
      if (sfg.version) setVersion(sfg.version);

      // Map SFG items to RawMaterial rows
      const calculatedRows = sfg.items.map((item: any) => {
        const row = {
          ...emptyRow(),
          itemCode: item.itemCode,
          rawMaterialName: item.rawMaterialName,
          uom: item.uom,
          recipe: item.recipe.toString(),
          allowancePercent: item.allowance.toString(),
          sfgCode: sfg.sfgCode,
        };
        return calculateRow(row, globalQty, globalConsumption);
      });

      setRows(calculatedRows);
      toast.success("SFG recipe loaded successfully!");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLookupLoading(false);
    }
  };

  const recipeSum = rows.reduce((sum: number, row) => {
    const val = parseFloat(row.recipe);
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  const bomSum = rows.reduce((sum: number, row) => {
    const val = parseFloat(row.rmConsumptionBom);
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  const oracleSum = rows.reduce((sum: number, row) => {
    const val = parseFloat(row.rmConsumptionOracle);
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  // Recalculate row values whenever global values or recipe changes
  const calculateRow = useCallback((row: RawMaterialRow, globalQ: string, globalC: string) => {
    const q = parseFloat(row.qty || globalQ);
    const c = parseFloat(row.consumption || globalC);
    const updated = { ...row };

    if (!isNaN(q) && !isNaN(c)) {
      updated.total = (q * c).toFixed(4);
    } else {
      updated.total = "";
    }

    const currentTotal = parseFloat(updated.total);
    const currentRecipe = parseFloat(updated.recipe);

    const scale = 100;

    if (!isNaN(currentTotal) && !isNaN(currentRecipe)) {
      updated.rmConsumptionBom = ((currentTotal * currentRecipe) / scale).toFixed(6);
    } else {
      updated.rmConsumptionBom = "";
    }

    const rmBomVal = parseFloat(updated.rmConsumptionBom);
    const allowVal = parseFloat(updated.allowancePercent);
    if (!isNaN(rmBomVal) && !isNaN(allowVal)) {
      updated.rmConsumptionOracle = (rmBomVal * (allowVal / 100)).toFixed(6);
    } else {
      updated.rmConsumptionOracle = "";
    }

    return updated;
  }, []);

  useEffect(() => {
    setRows(prev => prev.map(row => calculateRow(row, globalQty, globalConsumption)));
  }, [globalQty, globalConsumption, calculateRow]);

  const updateRow = useCallback((id: string, field: keyof RawMaterialRow, value: string) => {
    setRows((prev) => {
      const newRows = prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [field]: value };
        return calculateRow(updated, globalQty, globalConsumption);
      });
      return newRows;
    });
  }, [globalQty, globalConsumption, calculateRow]);

  const addRow = () => setRows((prev) => [...prev, emptyRow()]);
  const removeRow = (id: string) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));

  const handleSave = async () => {
    setError("");
    if (!version || !partName) {
      setError("Please fill in Version and Part Name.");
      return;
    }
    // Allow sum to be exactly 1 or exactly 100
    const isSumValid = Math.abs(recipeSum - 1) < 0.0001 || Math.abs(recipeSum - 100) < 0.0001;
    if (!isSumValid) {
      setError(`Recipe / Dimension total must be exactly 1 or 100. Current sum: ${recipeSum.toFixed(4)}`);
      return;
    }
    setSaving(true);
    try {
      const partRes = await fetch("/api/parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          declaredHead,
          partName,
          partCode: partCode || null,
          series,
          segmentName,
          sfgCode: sfgCodeLookup || null,
          recipeDimension: version,
          rawMaterials: rows.filter((r) => r.rawMaterialName || r.itemCode).map(r => ({
            ...r,
            qty: parseFloat(r.qty || globalQty) || null,
            consumption: parseFloat(r.consumption || globalConsumption) || null,
            total: r.total ? parseFloat(r.total) : null,
            recipe: r.recipe ? parseFloat(r.recipe) : null,
            rmConsumptionBom: r.rmConsumptionBom ? parseFloat(r.rmConsumptionBom) : null,
            allowancePercent: r.allowancePercent ? parseFloat(r.allowancePercent) : null,
            rmConsumptionOracle: r.rmConsumptionOracle ? parseFloat(r.rmConsumptionOracle) : null,
          })),
        }),
      });
      if (!partRes.ok) {
        const errorData = await partRes.json();
        throw new Error(errorData.details || errorData.error || "Failed to create part");
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      setPartName("");
      setPartCode("");
      setRows([emptyRow(), emptyRow(), emptyRow()]);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setSaving(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const arrayBuffer = await file.arrayBuffer();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) throw new Error("Could not read worksheet");

      const importedParts: any[] = [];
      let currentPart: any = null;

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header

        const segmentName = row.getCell(1).text?.trim();
        const declaredHead = row.getCell(2).text?.trim();
        const partName = row.getCell(3).text?.trim();
        const sfgNameValue = row.getCell(4).text?.trim(); 
        const partCode = row.getCell(5).text?.trim();
        const sfgCodeValue = row.getCell(6).text?.trim();
        const itemCode = row.getCell(7).text?.trim();
        const rawMaterialName = row.getCell(8).text?.trim();
        const recipe = parseFloat(row.getCell(9).text) || 0;
        const qty = parseFloat(row.getCell(10).text) || 0;
        const consumption = parseFloat(row.getCell(11).text) || 0;
        const allowancePercent = parseFloat(row.getCell(12).text) || 0;
        const uom = row.getCell(13).text?.trim();
        const categoryValue = row.getCell(14).text?.trim();
        const sfgSeriesValue = row.getCell(15).text?.trim(); // NEW: Separate SFG Series
        const partSeriesValue = row.getCell(16).text?.trim() || series; // NEW: Separate Part Series
        const partVersionValue = row.getCell(17).text?.trim(); // Shifted to 17

        // SKIP JUNK ROWS
        if (!partName && !rawMaterialName && !itemCode) return;
        if (partName === "Part Name") return;

        // Raw Material Data
        const rmData = {
          itemCode,
          rawMaterialName,
          uom: uom || "KG",
          qty,
          recipe,
          consumption,
          allowancePercent,
        };

        if (partName) {
          const isSamePart = currentPart && 
                            currentPart.partName === partName && 
                            currentPart.partSeries === partSeriesValue && 
                            currentPart.partVersion === partVersionValue &&
                            currentPart.category === categoryValue;

          if (!isSamePart) {
            currentPart = {
              partName,
              sfgName: sfgNameValue || partName,
              declaredHead: declaredHead || DECLARED_HEADS[0],
              segmentName: segmentName || SEGMENT_OPTIONS[0],
              partCode: partCode || sfgCodeValue || null,
              sfgCode: sfgCodeValue || null,
              partSeries: partSeriesValue || null,
              sfgSeries: sfgSeriesValue || partSeriesValue || null,
              category: categoryValue || null,
              partVersion: partVersionValue || null,
              sfgVersion: null,
              rawMaterials: [],
            };
            importedParts.push(currentPart);
          }
          currentPart.rawMaterials.push(rmData);
        } else if (currentPart) {
          currentPart.rawMaterials.push(rmData);
        }
      });

      if (importedParts.length === 0) throw new Error("No parts found in Excel");

      const res = await fetch("/api/parts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          parts: importedParts,
          defaultSeries: series,
          defaultVersion: version 
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.details || errorData.error || "Failed to upload parts");
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      router.push("/parts");
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
      e.target.value = "";
    }
  };

  const downloadTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Parts Import Template");

    const headers = [
      "Segment Name", "Declared Head", "Part Name", "SFG Name", "Part Code", "SFG Code", 
      "Item Code", "RM Name", "Material Recipe", "Qty", "Consumption", "Allowance %", 
      "UOM", "Category", "SFG Series", "Part Series", "Part Version"
    ];
    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true };

    // Format numeric columns (Recipe, QTY, cons, Allowance)
    [9, 10, 11, 12].forEach(col => {
      sheet.getColumn(col).numFmt = col === 10 ? "0" : "0.0000";
    });

    // Sample Row
    sheet.addRow([
      "PRE-PROCESS", "PLASTIC", "Liner Case", "Liner Assembly", "P1001", "R10001", 
      "ITM001", "HIPS Sheet", 1.5, 1, 1.5, 100, "KG", "PP", "Common", "500", "V1.0"
    ]);

    sheet.columns.forEach(column => {
      column.width = 20;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Parts_Import_Template.xlsx";
    a.click();
  };

  return (
    <div className="p-6 max-w-full mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/")} className="btn-ghost p-2">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">Add New Part</h1>
            <p className="text-gray-400 text-sm">Fill in details or upload from Excel</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={downloadTemplate} className="btn-ghost flex items-center gap-2 text-xs">
            <Download className="w-3.5 h-3.5" /> Template (v2)
          </button>
          <label className="btn-secondary flex items-center gap-2 text-xs cursor-pointer">
            <FileUp className="w-3.5 h-3.5" />
            {saving ? "Processing..." : "Import Excel"}
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelImport} disabled={saving} />
          </label>
        </div>
      </div>

      {error && (
        <div className="mb-4 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}
      {saved && (
        <div className="mb-4 bg-emerald-900/30 border border-emerald-600/40 rounded-xl px-4 py-3 text-emerald-300 text-sm">
          ✓ Part saved successfully!
        </div>
      )}


      {/* Part Meta */}
      <div className={`bg-gray-900 border rounded-2xl p-5 mb-5 transition-all ${HEAD_COLORS[declaredHead.toLowerCase()] || "border-gray-800"}`}>
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Part Details</h2>
        <div className="grid grid-cols-5 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Declared Head <span className="text-red-400">*</span></label>
            <select
              className="input-base w-full"
              value={declaredHead}
              onChange={(e) => setDeclaredHead(e.target.value)}
            >
              {DECLARED_HEADS.map((h) => <option key={h}>{h}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">SFG Code (Auto-fill)</label>
            <div className="flex gap-2">
              <input
                className="input-base flex-1"
                placeholder="Enter SFG Code..."
                value={sfgCodeLookup}
                onChange={(e) => setSfgCodeLookup(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSfgLookup()}
              />
              <button
                onClick={handleSfgLookup}
                disabled={lookupLoading}
                className="btn-secondary px-3"
              >
                {lookupLoading ? "..." : <Search className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">SFG Recipe Name</label>
            <input className="input-base w-full bg-gray-800/50" placeholder="Looked up name..." value={sfgName} readOnly tabIndex={-1} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Part Name <span className="text-red-400">*</span></label>
            <input className="input-base w-full" placeholder="e.g. Inner Liner" value={partName} onChange={(e) => setPartName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Part Code (Optional)</label>
            <input className="input-base w-full" placeholder="P0xxx" value={partCode} onChange={(e) => setPartCode(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Series</label>
            <select
              className="input-base w-full"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
            >
              <option value="">None</option>
              {seriesOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Segment Name</label>
            <select
              className="input-base w-full"
              value={segmentName}
              onChange={(e) => setSegmentName(e.target.value)}
            >
              {Array.from(new Set([...SEGMENT_OPTIONS, segmentName])).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Version / Ref <span className="text-red-400">*</span></label>
            <input className="input-base w-full" placeholder="V1, etc." value={version} onChange={(e) => setVersion(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Qty <span className="text-red-400">*</span></label>
            <input type="number" step="any" className="input-base w-full" placeholder="1" value={globalQty} onChange={(e) => setGlobalQty(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Cons. <span className="text-red-400">*</span></label>
            <input type="number" step="any" className="input-base w-full" placeholder="1.0" value={globalConsumption} onChange={(e) => setGlobalConsumption(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Raw Material Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden mb-5">
        <div className="px-5 py-3 border-b border-gray-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <Calculator className="w-4 h-4" /> Raw Materials
            <span className={`ml-4 text-[10px] px-2 py-0.5 rounded-full border ${(Math.abs(recipeSum - 1) < 0.0001 || Math.abs(recipeSum - 100) < 0.0001) ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"}`}>
              Sum: {recipeSum.toFixed(4)} {(Math.abs(recipeSum - 1) < 0.0001 || Math.abs(recipeSum - 100) < 0.0001) ? "✓" : "≠ 1/100"}
            </span>
          </h2>
          <button onClick={addRow} className="btn-ghost text-xs flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="bom-table w-full text-[11px]">
            <thead>
              <tr>
                <th style={{ width: 40 }}>#</th>
                <th style={{ minWidth: 150 }}>Raw Material Name</th>
                <th style={{ width: 80 }}>Item Code</th>
                <th style={{ width: 80 }}>SFG Code</th>
                <th style={{ width: 60 }}>Total</th>
                <th style={{ width: 70 }}>Recipe%</th>
                <th style={{ width: 80 }}>RM Cons (BOM)</th>
                <th style={{ width: 60 }}>Allow%</th>
                <th style={{ width: 80 }}>RM Cons (Oracle)</th>
                <th style={{ width: 70 }}>UOM</th>
                <th style={{ width: 40 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.id}>
                  <td className="text-center text-gray-500 text-[10px]">{idx + 1}</td>
                  {(["rawMaterialName", "itemCode", "sfgCode"] as const).map((field) => (
                    <td key={field}>
                      <input
                        type="text"
                        className="w-full bg-transparent border-0 outline-none text-gray-200 placeholder-gray-700 px-1"
                        placeholder="—"
                        value={row[field]}
                        onChange={(e) => updateRow(row.id, field, e.target.value)}
                      />
                    </td>
                  ))}
                  <td className="bg-gray-800/20">
                    <span className="text-blue-300 font-medium">{row.total || "—"}</span>
                  </td>
                  <td>
                    <input
                      type="number"
                      step="any"
                      className="w-full bg-transparent border-0 outline-none text-gray-200 placeholder-gray-700 px-1 font-bold"
                      placeholder="100"
                      value={row.recipe}
                      onChange={(e) => updateRow(row.id, "recipe", e.target.value)}
                    />
                  </td>
                  <td className="bg-emerald-900/10">
                    <span className="text-emerald-400 font-bold">{row.rmConsumptionBom || "—"}</span>
                  </td>
                  <td>
                    <input
                      type="number"
                      step="any"
                      className="w-full bg-transparent border-0 outline-none text-gray-200 placeholder-gray-700 px-1"
                      placeholder="0"
                      value={row.allowancePercent}
                      onChange={(e) => updateRow(row.id, "allowancePercent", e.target.value)}
                    />
                  </td>
                  <td className="bg-purple-900/10">
                    <span className="text-purple-300 font-bold">{row.rmConsumptionOracle || "—"}</span>
                  </td>
                  <td>
                    <select
                      className="w-full bg-transparent border-0 outline-none text-gray-200 px-1 cursor-pointer"
                      value={row.uom}
                      onChange={(e) => updateRow(row.id, "uom", e.target.value)}
                    >
                      {Array.from(new Set([...UOM_OPTIONS, row.uom])).filter(Boolean).map(opt => (
                        <option key={opt} className="bg-gray-900">{opt}</option>
                      ))}
                    </select>
                  </td>
                  <td className="text-center">
                    <button onClick={() => removeRow(row.id)} className="text-red-500/50 hover:text-red-400 transition-colors p-1">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-800/20 border-t border-gray-800">
                <td colSpan={4}></td>
                <td className="px-2 py-3 text-right font-black text-gray-500 uppercase text-[9px]">Totals:</td>
                <td className="px-2 py-3 text-center font-bold">
                  <span className={(Math.abs(recipeSum - 100) < 0.001) ? "text-emerald-400" : "text-red-400"}>
                    {recipeSum.toFixed(4)}
                  </span>
                </td>
                <td className="px-2 py-3 text-center">
                  <span className="text-emerald-500 font-black">{bomSum.toFixed(6)}</span>
                </td>
                <td></td>
                <td className="px-2 py-3 text-center">
                  <span className="text-purple-400 font-black">{oracleSum.toFixed(6)}</span>
                </td>
                <td colSpan={2} className="px-4 py-3 text-[9px] text-gray-600 italic">
                  Sum of Recipe must be 100.0
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 justify-end">
        <button onClick={() => router.push("/")} className="btn-ghost">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Part"}
        </button>
      </div>
    </div>
  );
}
