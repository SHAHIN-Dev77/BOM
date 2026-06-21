"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, ArrowLeft, FileUp } from "lucide-react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import ExcelJS from "exceljs";

interface SFGRow {
  itemCode: string;
  rawMaterialName: string;
  uom: string;
  recipe: string;
  qty: string;
  consumption: string;
  allowance: string;
}

export default function AddSFGClient() {
  const router = useRouter();
  const [sfgCode, setSfgCode] = useState("");
  const [recipeName, setRecipeName] = useState("");
  const [version, setVersion] = useState("");
  const [series, setSeries] = useState("");
  const [category, setCategory] = useState("");
  const [seriesList, setSeriesList] = useState<string[]>([]);
  const [categoryList, setCategoryList] = useState<string[]>([]);

  const [rows, setRows] = useState<SFGRow[]>([
    { itemCode: "", rawMaterialName: "", uom: "", recipe: "", qty: "1", consumption: "0", allowance: "100" },
  ]);

  useEffect(() => {
    const fetchNextCode = async () => {
      try {
        const res = await fetch("/api/sfg/generate-code", { cache: "no-store" });
        const data = await res.json();
        if (data.code) setSfgCode(data.code);
      } catch (e) {
        console.error("Failed to fetch next SFG code");
      }
    };
    const fetchSeries = async () => {
      try {
        const res = await fetch("/api/series");
        const data = await res.json();
        setSeriesList(data.map((s: any) => s.name));
      } catch (e) {
        console.error("Failed to fetch series list");
      }
    };
    const fetchCategories = async () => {
      try {
        const res = await fetch("/api/sfg-categories");
        const data = await res.json();
        setCategoryList(data.map((c: any) => c.name));
      } catch (e) {
        console.error("Failed to fetch categories");
      }
    };
    fetchNextCode();
    fetchSeries();
    fetchCategories();
  }, []);

  // Auto-versioning logic
  useEffect(() => {
    if (recipeName && category) {
      const timer = setTimeout(async () => {
        try {
          const res = await fetch(`/api/sfg/next-version?recipeName=${encodeURIComponent(recipeName)}&category=${encodeURIComponent(category)}&series=${encodeURIComponent(series)}`, { cache: "no-store" });
          const data = await res.json();
          if (data.version) setVersion(data.version);
        } catch (e) {
          console.error("Failed to fetch next version");
        }
      }, 500); // Debounce
      return () => clearTimeout(timer);
    }
  }, [recipeName, category, series]);



  const addRow = () => {
    setRows([...rows, { itemCode: "", rawMaterialName: "", uom: "", recipe: "", qty: "1", consumption: "0", allowance: "100" }]);
  };

  const removeRow = (index: number) => {
    if (rows.length > 1) {
      const newRows = [...rows];
      newRows.splice(index, 1);
      setRows(newRows);
    }
  };

  const updateRow = async (index: number, field: keyof SFGRow, value: string) => {
    // 1. Update the typed value immediately to keep the UI responsive
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });

    // 2. If itemCode is being updated, trigger the auto-fill lookup
    if (field === "itemCode" && value.trim().length >= 3) {
      try {
        const res = await fetch(`/api/raw-materials/${encodeURIComponent(value.trim())}`);
        if (res.ok) {
          const rm = await res.json();
          setRows((prev) => {
            const next = [...prev];
            // Race condition check: only update if the item code hasn't changed since the fetch started
            if (next[index] && next[index].itemCode === value) {
              next[index] = {
                ...next[index],
                rawMaterialName: rm.name,
                uom: rm.uom,
              };
              toast.success(`Found: ${rm.name}`, { id: `fill-${index}` });
            }
            return next;
          });
        }
      } catch (e) {
        // Silent fail for lookup errors
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sfgCode || !recipeName) {
      toast.error("SFG Code and SFG Item Name are required");
      return;
    }

    const validItems = rows.filter(r => r.itemCode.trim() !== "");
    if (validItems.length === 0) {
      toast.error("Please add at least one material with an Item Code");
      return;
    }

    const loadingToast = toast.loading("Creating SFG Item...");

    try {
      const response = await fetch("/api/sfg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sfgCode,
          recipeName,
          series,
          category,
          version,
          items: validItems,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create SFG Item");
      }

      toast.success("SFG Item created successfully", { id: loadingToast });
      router.push("/sfg");
    } catch (error: any) {
      toast.error(error.message, { id: loadingToast });
    }
  };

  const calculateRMConsumption = (recipe: string, qty: string, consumption: string, allowance: string) => {
    const r = parseFloat(recipe) || 0;
    const q = parseFloat(qty) || 0;
    const c = parseFloat(consumption) || 0;
    const a = parseFloat(allowance) || 0;
    const res = (q * c * (r / 100)) * (a / 100);
    return res.toFixed(6);
  };

  const totalRecipe = rows.reduce((sum, row) => sum + (parseFloat(row.recipe) || 0), 0);

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const loadingToast = toast.loading("Parsing SFG items...");
    try {
      const workbook = new ExcelJS.Workbook();
      const buffer = await file.arrayBuffer();
      await workbook.xlsx.load(buffer);
      const sheet = workbook.worksheets[0];
      const newRows: SFGRow[] = [];

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip headers
        
        const itemCode = row.getCell(1).text.trim() || row.getCell(5).text.trim(); // Flexible columns
        const name = row.getCell(2).text.trim() || row.getCell(6).text.trim();
        const uom = row.getCell(3).text.trim() || row.getCell(7).text.trim();
        const recipe = row.getCell(4).value || row.getCell(8).value;
        const allowance = row.getCell(5).value || row.getCell(9).value;

        if (itemCode) {
            newRows.push({
              itemCode,
              rawMaterialName: name,
              uom: uom || "KG",
              recipe: recipe?.toString() || "100",
              qty: "1", // Default if not in simple excel
              consumption: (recipe?.toString() === "100") ? (row.getCell(4).value?.toString() || "0") : "0", 
              allowance: allowance?.toString() || "100",
            });
        }
      });

      if (newRows.length > 0) {
        setRows(newRows);
        toast.success(`Imported ${newRows.length} items`, { id: loadingToast });
      } else {
        toast.error("No valid items found in Excel", { id: loadingToast });
      }
    } catch (err) {
      toast.error("Failed to parse Excel file", { id: loadingToast });
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="p-10 max-w-[1200px] mx-auto min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-12">
        <div className="flex items-center gap-6">
          <Link
            href="/sfg"
            className="p-4 bg-gray-900 text-gray-400 rounded-2xl hover:text-white hover:bg-gray-800 transition-all border border-gray-800 shadow-xl"
          >
            <ArrowLeft className="w-6 h-6" />
          </Link>
          <div>
            <h1 className="text-4xl font-black text-white tracking-tighter mb-2">
              Create SFG Recipe
            </h1>
            <p className="text-gray-500 font-medium italic">Define material breakdown for standard assembly</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-3 px-6 py-4 bg-gray-900 text-indigo-400 rounded-2xl font-bold text-sm hover:bg-gray-800 transition-all border border-gray-800 cursor-pointer">
            <FileUp className="w-5 h-5" />
            Import Excel
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelImport} />
          </label>
          <button
            onClick={handleSubmit}
            className="flex items-center gap-3 px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black text-lg hover:bg-indigo-700 transition-all shadow-2xl shadow-indigo-500/20 hover:-translate-y-1 active:scale-95"
          >
            <Save className="w-6 h-6" />
            Save SFG Item
          </button>
        </div>
      </div>

      {/* Form Context */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10 bg-gray-900/50 backdrop-blur-xl p-8 rounded-[2.5rem] border border-gray-800 shadow-2xl">
        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1 flex justify-between">
            SFG Code
            <span className="text-[10px] text-indigo-500 lowercase">Auto-generated</span>
          </label>
          <input
            type="text"
            value={sfgCode}
            onChange={(e) => setSfgCode(e.target.value)}
            placeholder="Generating code..."
            className="w-full px-5 py-4 bg-gray-950 text-indigo-400 rounded-2xl border border-gray-800 focus:border-indigo-500 transition-all outline-none font-bold placeholder:text-gray-700"
          />
        </div>
        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">SFG Item Name</label>
          <input
            type="text"
            value={recipeName}
            onChange={(e) => setRecipeName(e.target.value)}
            placeholder="e.target. Cabinet Liner"
            className="w-full px-5 py-4 bg-gray-950 text-white rounded-2xl border border-gray-800 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none font-medium placeholder:text-gray-700"
          />
        </div>

        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-5 py-4 bg-gray-950 text-white rounded-2xl border border-gray-800 focus:border-indigo-500 transition-all outline-none font-medium"
          >
            <option value="">Select Category</option>
            {categoryList.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1 flex justify-between">
            Version
            <span className="text-[10px] text-indigo-500 lowercase">Auto-filled</span>
          </label>
          <input
            type="text"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder="PP01"
            className="w-full px-5 py-4 bg-gray-950 text-white rounded-2xl border border-gray-800 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none font-medium placeholder:text-gray-700"
          />
        </div>

        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1">Series</label>
          <select
            value={series}
            onChange={(e) => setSeries(e.target.value)}
            className="w-full px-5 py-4 bg-gray-950 text-white rounded-2xl border border-gray-800 focus:border-indigo-500 transition-all outline-none font-medium"
          >
            <option value="">Select Series</option>
            {seriesList.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Materials Table */}
      <div className="bg-gray-900 rounded-[2.5rem] border border-gray-800 shadow-2xl overflow-hidden mb-10">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-950/50 border-b border-gray-800 text-left">
                <th className="px-6 py-6 text-xs font-bold text-gray-500 uppercase tracking-widest">Item Code</th>
                <th className="px-6 py-6 text-xs font-bold text-gray-500 uppercase tracking-widest">Material Name</th>
                <th className="px-6 py-6 text-xs font-bold text-gray-500 uppercase tracking-widest">UOM</th>
                <th className="px-6 py-6 text-xs font-bold text-gray-500 uppercase tracking-widest text-right">Recipe</th>
                <th className="px-6 py-6 text-xs font-bold text-gray-500 uppercase tracking-widest text-right">Allowance (%)</th>
                <th className="px-6 py-6 text-xs font-bold text-gray-500 uppercase tracking-widest text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {rows.map((row, index) => (
                <tr key={index} className="hover:bg-gray-800/30 transition-all group">
                  <td className="px-6 py-4">
                    <input
                      type="text"
                      value={row.itemCode}
                      onChange={(e) => updateRow(index, "itemCode", e.target.value)}
                      className="w-full bg-gray-950/50 text-indigo-400 font-mono font-bold px-4 py-3 rounded-xl border border-transparent focus:border-indigo-500 outline-none transition-all placeholder:text-gray-800"
                      placeholder="ITM-000"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="text"
                      value={row.rawMaterialName}
                      onChange={(e) => updateRow(index, "rawMaterialName", e.target.value)}
                      className="w-full bg-gray-950/50 text-gray-200 px-4 py-3 rounded-xl border border-transparent focus:border-indigo-500 outline-none transition-all placeholder:text-gray-800"
                      placeholder="Material name..."
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="text"
                      value={row.uom}
                      onChange={(e) => updateRow(index, "uom", e.target.value)}
                      className="w-20 bg-gray-950/50 text-center text-gray-400 px-4 py-3 rounded-xl border border-transparent focus:border-indigo-500 outline-none transition-all"
                      placeholder="KG"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="number"
                      step="any"
                      value={row.recipe}
                      onChange={(e) => updateRow(index, "recipe", e.target.value)}
                      className="w-24 bg-gray-950/50 text-white font-bold px-4 py-3 rounded-xl border border-transparent focus:border-indigo-500 outline-none transition-all text-right"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="number"
                      step="any"
                      value={row.allowance}
                      onChange={(e) => updateRow(index, "allowance", e.target.value)}
                      className="w-24 bg-gray-950/50 text-gray-400 px-4 py-3 rounded-xl border border-transparent focus:border-indigo-500 outline-none transition-all text-right"
                    />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <button
                      onClick={() => removeRow(index)}
                      className="p-3 text-red-500/30 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div className="p-8 bg-gray-950/30 flex items-center justify-between border-t border-gray-800">
          <button
            onClick={addRow}
            className="flex items-center gap-3 px-6 py-3 bg-gray-800 text-gray-300 hover:text-white hover:bg-gray-700 rounded-2xl font-bold transition-all border border-gray-700"
          >
            <Plus className="w-5 h-5" />
            Add New Material
          </button>
          
          <div className="flex items-center gap-12 px-8">
            <div className="flex flex-col items-end gap-1">
              <span className="text-[10px] text-gray-500 font-black uppercase tracking-[0.2em]">Total Recipe Sum</span>
              <span className={`text-2xl font-black ${
                Math.abs(totalRecipe - 100) < 0.01 || Math.abs(totalRecipe - 1) < 0.001 
                ? "text-emerald-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.3)]" 
                : "text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.3)]"
              }`}>
                {totalRecipe.toFixed(4)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
