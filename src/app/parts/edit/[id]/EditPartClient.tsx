"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, ArrowLeft, Calculator, Search } from "lucide-react";
import { toast } from "react-hot-toast";

const DECLARED_HEADS = [
  "Cooling BOM",
  "Electrical BOM",
  "Store-Chemicals",
  "SFG Assembly",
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
  "SFG Extrusion"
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

type RawMaterialRow = {
  id: string;
  rawMaterialName: string;
  itemCode: string;
  sfgCode: string;
  uom: string;
  total: string;
  recipe: string;
  rmConsumptionBom: string;
  allowancePercent: string;
  rmConsumptionOracle: string;
  qty?: string;
  consumption?: string;
};

const emptyRow = (): RawMaterialRow => ({
  id: Math.random().toString(36).slice(2),
  rawMaterialName: "",
  itemCode: "",
  sfgCode: "",
  uom: UOM_OPTIONS[0],
  total: "",
  recipe: "",
  rmConsumptionBom: "",
  allowancePercent: "",
  rmConsumptionOracle: "",
});

export default function EditPartClient({ initialPart }: { initialPart: any }) {
  const router = useRouter();

  const [version, setVersion] = useState(initialPart.recipeDimension || "");
  const [declaredHead, setDeclaredHead] = useState(initialPart.declaredHead || DECLARED_HEADS[0]);
  const [partName, setPartName] = useState(initialPart.partName || "");
  const [partCode, setPartCode] = useState(initialPart.partCode || "");
  const [series, setSeries] = useState(initialPart.series || "");
  const [segmentName, setSegmentName] = useState(initialPart.segmentName || SEGMENT_OPTIONS[0]);
  const [sfgCodeLookup, setSfgCodeLookup] = useState(initialPart.sfgCode || "");

  const [rows, setRows] = useState<RawMaterialRow[]>(
    initialPart.rawMaterials?.length > 0
      ? initialPart.rawMaterials.map((rm: any) => ({
        ...rm,
        id: rm.id,
        total: rm.total?.toString() || "",
        recipe: rm.recipe?.toString() || "",
        rmConsumptionBom: rm.rmConsumptionBom?.toString() || "",
        allowancePercent: rm.allowancePercent?.toString() || "",
        rmConsumptionOracle: rm.rmConsumptionOracle?.toString() || "",
      }))
      : [emptyRow()]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Extract global values from the first raw material if they were stored there
  const [globalQty, setGlobalQty] = useState(initialPart.rawMaterials?.[0]?.qty?.toString() || "");
  const [globalConsumption, setGlobalConsumption] = useState(initialPart.rawMaterials?.[0]?.consumption?.toString() || "");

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
  }, []);

  const handleSfgLookup = async () => {
    if (!sfgCodeLookup.trim()) return;
    setLookupLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/sfg/${sfgCodeLookup}`);
      if (!res.ok) throw new Error("SFG Code not found");
      const sfg = await res.json();

      if (sfg.recipeName) setPartName(sfg.recipeName);
      if (sfg.series) setSeries(sfg.series);
      if (sfg.version) setVersion(sfg.version);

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

  const calculateRow = useCallback((row: RawMaterialRow, qty: string, cons: string) => {
    const q = parseFloat(qty);
    const c = parseFloat(cons);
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
    const isSumValid = Math.abs(recipeSum - 1) < 0.0001 || Math.abs(recipeSum - 100) < 0.0001;
    if (!isSumValid) {
      setError(`Recipe / Dimension total must be exactly 1 or 100. Current sum: ${recipeSum.toFixed(4)}`);
      return;
    }
    setSaving(true);
    try {
      const partRes = await fetch(`/api/parts/${initialPart.id}`, {
        method: "PATCH",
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
            qty: globalQty ? parseFloat(globalQty) : null,
            consumption: globalConsumption ? parseFloat(globalConsumption) : null,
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
        throw new Error(errorData.details || errorData.error || "Failed to update part");
      }

      toast.success("Part updated successfully!");
      router.push("/parts");
      router.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-full mx-auto">
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="btn-ghost p-2">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">Edit Part</h1>
            <p className="text-gray-400 text-sm">Modify global part details</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-5">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Context / Reference</h2>
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Version / Reference <span className="text-red-400">*</span></label>
            <input className="input-base w-full" placeholder="e.g. V1, Base Model, etc." value={version} onChange={(e) => setVersion(e.target.value)} />
          </div>
        </div>
      </div>

      <div className={`bg-gray-900 border rounded-2xl p-5 mb-5 transition-all ${HEAD_COLORS[declaredHead.toLowerCase()] || "border-gray-800"}`}>
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Part Details</h2>
        <div className="grid grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Declared Head <span className="text-red-400">*</span></label>
            <select className="input-base w-full" value={declaredHead} onChange={(e) => setDeclaredHead(e.target.value)}>
              {DECLARED_HEADS.map((h) => <option key={h}>{h}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">SFG Code (Auto-fill)</label>
            <div className="flex gap-2">
              <input className="input-base flex-1" placeholder="Enter SFG Code..." value={sfgCodeLookup} onChange={(e) => setSfgCodeLookup(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSfgLookup()} />
              <button onClick={handleSfgLookup} disabled={lookupLoading} className="btn-secondary px-3">
                {lookupLoading ? "..." : <Search className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Part Name <span className="text-red-400">*</span></label>
            <input className="input-base w-full" placeholder="e.g. Inner Liner" value={partName} onChange={(e) => setPartName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Part Code</label>
            <input className="input-base w-full" placeholder="e.g. P12345" value={partCode} onChange={(e) => setPartCode(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Series</label>
            <select className="input-base w-full" value={series} onChange={(e) => setSeries(e.target.value)}>
              <option value="">None (Unassigned)</option>
              {seriesOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Segment Name</label>
            <select className="input-base w-full" value={segmentName} onChange={(e) => setSegmentName(e.target.value)}>
              {Array.from(new Set([...SEGMENT_OPTIONS, segmentName])).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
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
                <th style={{ minWidth: 200 }}>Raw Material Name</th>
                <th style={{ width: 90 }}>Item Code</th>
                <th style={{ width: 90 }}>SFG Code</th>
                <th style={{ width: 70 }}>Total</th>
                <th style={{ width: 80 }}>Recipe/Dim.</th>
                <th style={{ width: 80 }}>RM Cons (BOM)</th>
                <th style={{ width: 70 }}>Allow%</th>
                <th style={{ width: 90 }}>RM Cons (Oracle)</th>
                <th style={{ width: 80 }}>UOM</th>
                <th style={{ width: 50 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.id}>
                  <td className="text-center text-gray-500 text-[10px]">{idx + 1}</td>
                  {(["rawMaterialName", "itemCode", "sfgCode"] as const).map((field) => (
                    <td key={field}>
                      <input type="text" className="w-full bg-transparent border-0 outline-none text-gray-200 placeholder-gray-700 px-1" placeholder="—" value={row[field]} onChange={(e) => updateRow(row.id, field, e.target.value)} />
                    </td>
                  ))}
                  <td className="bg-gray-800/20">
                    <span className="text-blue-300 font-medium">{row.total || "—"}</span>
                  </td>
                  <td>
                    <input type="number" step="any" className="w-full bg-transparent border-0 outline-none text-gray-200 placeholder-gray-700 px-1 font-bold" placeholder="1" value={row.recipe} onChange={(e) => updateRow(row.id, "recipe", e.target.value)} />
                  </td>
                  <td className="bg-emerald-900/10">
                    <span className="text-emerald-400 font-bold">{row.rmConsumptionBom || "—"}</span>
                  </td>
                  <td>
                    <input type="number" step="any" className="w-full bg-transparent border-0 outline-none text-gray-200 placeholder-gray-700 px-1" placeholder="0" value={row.allowancePercent} onChange={(e) => updateRow(row.id, "allowancePercent", e.target.value)} />
                  </td>
                  <td className="bg-purple-900/10">
                    <span className="text-purple-300 font-bold">{row.rmConsumptionOracle || "—"}</span>
                  </td>
                  <td>
                    <select className="w-full bg-transparent border-0 outline-none text-gray-200 px-1 cursor-pointer" value={row.uom} onChange={(e) => updateRow(row.id, "uom", e.target.value)}>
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
          </table>
        </div>
      </div>

      <div className="flex items-center gap-3 justify-end">
        <button onClick={() => router.push("/parts")} className="btn-ghost">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Updating..." : "Update Part"}
        </button>
      </div>
    </div>
  );
}
