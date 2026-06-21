"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, ChevronRight, Package, Calendar, Tag, FileUp, Download, Globe, PackagePlus, RefreshCcw, Edit2 } from "lucide-react";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "react-hot-toast";
import DeleteSFGButton from "@/components/DeleteSFGButton";
import GlobalSFGActionModal from "@/components/GlobalSFGActionModal";

interface SFG {
  id: string;
  sfgCode: string;
  recipeName: string;
  series: string | null;
  category: string | null;
  version: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: {
    name: string | null;
    hrmsId: string;
  } | null;
  items: any[];
  usageCount?: number;
  fullBomCount?: number;
}

export default function SFGListClient({ isSuperUser }: { isSuperUser: boolean }) {
  const [sfgs, setSfgs] = useState<SFG[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [seriesFilter, setSeriesFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selectedSfgForGlobal, setSelectedSfgForGlobal] = useState<SFG | null>(null);
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchSfgs();
  }, []);

  const fetchSfgs = async () => {
    try {
      const res = await fetch("/api/sfg");
      const data = await res.json();
      if (Array.isArray(data)) {
        setSfgs(data);
      } else {
        setSfgs([]);
      }
    } catch (error) {
      console.error("Failed to fetch SFGs");
    } finally {
      setLoading(false);
    }
  };

  const seriesOptions = Array.from(new Set(sfgs.map(s => s.series || "Common"))).sort();
  const categoryOptions = Array.from(new Set(sfgs.map(s => s.category || "Uncategorized"))).sort();

  const filteredSfgs = sfgs.filter((sfg) => {
    const matchSearch =
      sfg.sfgCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sfg.recipeName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSeries =
      seriesFilter === "all" || (sfg.series || "Common") === seriesFilter;
    const matchCategory =
      categoryFilter === "all" || (sfg.category || "Uncategorized") === categoryFilter;
    return matchSearch && matchSeries && matchCategory;
  });

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const toggleSelect = (code: string) => {
    const newSet = new Set(selectedCodes);
    if (newSet.has(code)) newSet.delete(code);
    else newSet.add(code);
    setSelectedCodes(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedCodes.size === filteredSfgs.length) {
      setSelectedCodes(new Set());
    } else {
      setSelectedCodes(new Set(filteredSfgs.map(s => s.sfgCode)));
    }
  };

  const handleBatchDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedCodes.size} SFG recipes? This cannot be undone.`)) return;

    const loadingToast = toast.loading(`Deleting ${selectedCodes.size} SFGs...`);
    try {
      const res = await fetch("/api/sfg/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codes: Array.from(selectedCodes) }),
      });

      if (!res.ok) throw new Error("Failed to delete SFGs");
      toast.success("Batch delete successful!", { id: loadingToast });
      fetchSfgs();
      setSelectedCodes(new Set());
    } catch (e) {
      toast.error("Delete failed: " + String(e), { id: loadingToast });
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const loadingToast = toast.loading("Processing SFG Excel...");
    try {
      const workbook = new ExcelJS.Workbook();
      const buffer = await file.arrayBuffer();
      await workbook.xlsx.load(buffer);
      const sheet = workbook.worksheets[0];
      
      const sfgsMap = new Map<string, any>();

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip headers

        const sfgCode = row.getCell(1).text.trim();
        const recipeName = row.getCell(2).text.trim();
        const series = row.getCell(3).text.trim();
        const category = row.getCell(4).text.trim();
        // Version (Cell 5) is removed, shifting everything else
        const itemCode = row.getCell(5).text.trim();
        const rawMaterialName = row.getCell(6).text.trim();
        const uom = row.getCell(7).text.trim();
        const recipe = row.getCell(8).value;
        const allowance = row.getCell(9).value;

        const key = `${recipeName}-${category}-${series}`;
        if (!recipeName) return;

        if (!sfgsMap.has(key)) {
          sfgsMap.set(key, {
            sfgCode: sfgCode || `TEMP-${Date.now()}-${rowNumber}`,
            recipeName: recipeName || "Unnamed SFG",
            series,
            category,
            version: "", // Let backend auto-generate
            items: []
          });
        }

        if (itemCode) {
          const sfg = sfgsMap.get(key);
          const isDuplicate = sfg.items.some((it: any) => it.itemCode === itemCode);
          
          if (isDuplicate) {
            toast.error(`Duplicate item code "${itemCode}" found in SFG "${recipeName}"`, { id: loadingToast });
            throw new Error(`Duplicate item code "${itemCode}" in Excel`);
          }

          sfg.items.push({
            itemCode,
            rawMaterialName,
            uom,
            recipe: parseFloat(recipe?.toString() || "0"),
            allowance: parseFloat(allowance?.toString() || "100"),
          });
        }
      });

      const sfgsArray = Array.from(sfgsMap.values());
      
      const res = await fetch("/api/sfg/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sfgs: sfgsArray }),
      });

      if (!res.ok) throw new Error("Failed to upload SFGs");
      
      toast.success(`Successfully imported ${sfgsArray.length} SFGs`, { id: loadingToast });
      fetchSfgs(); // Refresh list
    } catch (err: any) {
      toast.error(err.message || "Failed to process Excel", { id: loadingToast });
    } finally {
      e.target.value = "";
    }
  };

  const downloadTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("SFG Import Template");
    
    sheet.addRow([
      "SFG Code", 
      "SFG Item Name", 
      "Series",
      "Category",
      "Material Code", 
      "Material Name", 
      "UOM", 
      "Recipe", 
      "Allowance (%)"
    ]);

    // Sample row
    sheet.addRow(["R10001", "Cabinet Assembly", "500", "PP", "ITM001", "HIPS Sheet", "KG", 1.5, 100]);
    sheet.addRow(["R10001", "Cabinet Assembly", "500", "PP", "ITM002", "Glue", "KG", 0.2, 105]);
    
    // Notes row
    sheet.addRow([]);
    const noteRow = sheet.addRow(["NOTES: Rows with the same SFG Item Name + Series + Category are grouped as one SFG recipe. Version will be auto-generated based on Category if not provided."]);
    noteRow.getCell(1).font = { italic: true, color: { argb: "FFFF9800" } };
    sheet.mergeCells(`A${noteRow.number}:I${noteRow.number}`);

    sheet.columns.forEach(column => {
      column.width = 20;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "SFG_Import_Template.xlsx";
    a.click();
  };

  return (
    <div className="p-10 max-w-[1400px] mx-auto min-h-screen">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-12">
        <div>
          <h1 className="text-5xl font-black text-white tracking-tighter mb-3">
            SFG Item Library
          </h1>
          <p className="text-gray-500 font-medium text-lg italic">
            Manage your standard assembly recipes and material definitions
          </p>
        </div>
        <div className="flex items-center gap-4">
          {isSuperUser && selectedCodes.size > 0 && (
            <button
              onClick={handleBatchDelete}
              className="flex items-center justify-center gap-3 px-6 py-4 bg-red-600 text-white rounded-2xl font-bold text-sm hover:bg-red-700 transition-all shadow-xl shadow-red-500/20 animate-in fade-in zoom-in"
            >
              Delete Selected ({selectedCodes.size})
            </button>
          )}
          <button
            onClick={downloadTemplate}
            className="flex items-center justify-center gap-3 px-6 py-4 bg-gray-900 text-gray-400 rounded-2xl font-bold text-sm hover:bg-gray-800 transition-all border border-gray-800"
          >
            <Download className="w-5 h-5" />
            Template (v2)
          </button>
          <label className="flex items-center justify-center gap-3 px-6 py-4 bg-gray-900 text-indigo-400 rounded-2xl font-bold text-sm hover:bg-gray-800 transition-all border border-gray-800 cursor-pointer">
            <FileUp className="w-5 h-5" />
            Import Excel
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelImport} />
          </label>
          <Link
            href="/sfg/new"
            className="flex items-center justify-center gap-3 px-8 py-5 bg-indigo-600 text-white rounded-[2rem] font-black text-lg hover:bg-indigo-700 transition-all shadow-2xl shadow-indigo-500/20 hover:-translate-y-1 active:scale-95 group"
          >
            <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform duration-300" />
            Create SFG Item
          </Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-12">
        <div className="relative flex-1 group">
          <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
            <Search className="w-7 h-7 text-gray-600 group-focus-within:text-indigo-500 transition-colors" />
          </div>
          <input
            type="text"
            placeholder="Search by SFG code or item name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-16 pr-8 py-6 bg-gray-900/50 backdrop-blur-xl text-white rounded-[2.5rem] border-2 border-gray-800 focus:border-indigo-500 focus:ring-8 focus:ring-indigo-500/5 outline-none transition-all text-xl font-bold placeholder:text-gray-700 shadow-2xl"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-6 py-4 bg-gray-900/50 text-white rounded-[2.5rem] border-2 border-gray-800 focus:border-indigo-500 outline-none transition-all font-bold text-sm shadow-2xl cursor-pointer min-w-[160px]"
        >
          <option value="all">All Categories</option>
          {categoryOptions.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={seriesFilter}
          onChange={(e) => setSeriesFilter(e.target.value)}
          className="px-6 py-4 bg-gray-900/50 text-white rounded-[2.5rem] border-2 border-gray-800 focus:border-indigo-500 outline-none transition-all font-bold text-sm shadow-2xl cursor-pointer min-w-[160px]"
        >
          <option value="all">All Series</option>
          {seriesOptions.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex flex-col justify-center items-center h-96 gap-4">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-indigo-500"></div>
          <p className="text-gray-600 font-bold tracking-widest uppercase text-xs">Loading Library...</p>
        </div>
      ) : (
        <div className="bg-gray-900/50 backdrop-blur-3xl rounded-[3rem] border border-gray-800 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] overflow-hidden">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-950/50 border-b border-gray-800 text-left">
                <th className="w-16 px-6 text-center">
                  <input 
                    type="checkbox" 
                    checked={selectedCodes.size === filteredSfgs.length && filteredSfgs.length > 0}
                    onChange={toggleSelectAll}
                    className="w-5 h-5 rounded border-gray-800 bg-gray-900 text-indigo-600"
                  />
                </th>
                <th className="w-16"></th>
                <th className="px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wider">SFG Code</th>
                <th className="px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wider">SFG Item Name</th>
                <th className="px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wider text-center">Category</th>
                <th className="px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wider text-center">Version</th>
                <th className="px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wider text-center">Materials</th>
                <th className="px-4 py-3 text-xs font-black text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/30">
              {filteredSfgs.map((sfg) => (
                <React.Fragment key={sfg.id}>
                    <tr 
                    className={`hover:bg-indigo-500/5 transition-all group cursor-pointer ${expandedId === sfg.id ? 'bg-indigo-500/5' : ''}`}
                    onClick={() => toggleExpand(sfg.id)}
                  >
                    <td className="px-4 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        checked={selectedCodes.has(sfg.sfgCode)}
                        onChange={() => toggleSelect(sfg.sfgCode)}
                        className="w-4 h-4 rounded border-gray-800 bg-gray-900 text-indigo-600"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <ChevronRight className={`w-4 h-4 text-gray-600 group-hover:text-indigo-400 transition-all ${expandedId === sfg.id ? 'rotate-90 text-indigo-500' : ''}`} />
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-indigo-400 font-black text-sm tracking-wider">{sfg.sfgCode}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div>
                        <p className="font-black text-white text-sm group-hover:text-indigo-400 transition-colors">{sfg.recipeName}</p>
                        {sfg.updatedBy && (
                          <p className="text-[9px] text-gray-600 font-bold uppercase mt-0.5">
                            By <span className="text-indigo-500/70">{sfg.updatedBy.name || sfg.updatedBy.hrmsId}</span>
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-2.5 text-center">
                      <span className="px-3 py-1 bg-indigo-600/10 text-indigo-400 rounded-full font-black text-[9px] uppercase tracking-widest border border-indigo-500/20">
                        {sfg.category || "—"}
                      </span>
                    </td>

                    <td className="px-4 py-2.5 text-center">
                      <span className="px-3 py-1 bg-gray-950 text-gray-500 rounded-full font-black text-[9px] uppercase tracking-widest border border-gray-800">
                        {sfg.version || "V1.0"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 rounded-md font-bold text-xs border border-indigo-500/20">
                        {sfg.items.length} Mat
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        {isSuperUser && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSfgForGlobal(sfg);
                            }}
                            className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all border border-emerald-500/20 group/btn"
                            title="Global Replace"
                          >
                            <RefreshCcw className="w-3.5 h-3.5 group-hover/btn:rotate-180 transition-transform duration-500" />
                          </button>
                        )}
                        <Link
                          href={`/sfg/${sfg.id}/edit`}
                          className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500 hover:text-white transition-all border border-indigo-500/20"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Link>
                        {isSuperUser && <DeleteSFGButton sfgCode={sfg.sfgCode} />}
                      </div>
                    </td>
                  </tr>

                  
                  {expandedId === sfg.id && (
                    <tr className="bg-gray-950/40">
                      <td colSpan={8} className="px-10 py-10">
                        <div className="bg-gray-950/50 rounded-3xl border border-gray-800 p-8 shadow-inner animate-in slide-in-from-top-4 duration-300">
                          <h4 className="text-xs font-black text-gray-600 uppercase tracking-[0.2em] mb-6 flex items-center gap-3">
                            <Package className="w-4 h-4" />
                            Material Breakdown
                          </h4>
                          <table className="w-full">
                            <thead>
                              <tr className="text-left text-[10px] font-black text-gray-500 uppercase tracking-widest border-b border-gray-800">
                                <th className="px-4 py-3">Material Code</th>
                                <th className="px-4 py-3">Material Name</th>
                                <th className="px-4 py-3 text-center">UOM</th>
                                <th className="px-4 py-3 text-right">Recipe %</th>
                                <th className="px-4 py-3 text-right">Allowance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-800/20">
                              {sfg.items?.map((item: any) => {
                                return (
                                  <tr key={item.id} className="text-sm font-medium text-gray-400">
                                    <td className="px-4 py-4 font-mono text-indigo-500/70">{item.itemCode}</td>
                                    <td className="px-4 py-4 text-gray-300">{item.rawMaterialName}</td>
                                    <td className="px-4 py-4 text-center">
                                      <span className="px-2 py-0.5 bg-gray-900 rounded-md text-[10px]">{item.uom}</span>
                                    </td>
                                    <td className="px-4 py-4 text-right font-bold text-white">{item.recipe}</td>
                                    <td className="px-4 py-4 text-right text-gray-600">{item.allowance}%</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && filteredSfgs.length === 0 && (
        <div className="text-center py-40 bg-gray-900/20 rounded-[4rem] border-4 border-dashed border-gray-800/50">
          <div className="bg-gray-900 w-32 h-32 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 border border-gray-800 shadow-2xl">
            <Search className="w-16 h-16 text-gray-800" />
          </div>
          <h2 className="text-4xl font-black text-white mb-4 tracking-tight">No Items Found</h2>
          <p className="text-gray-600 font-bold text-lg">Try a different search or create a new SFG definition.</p>
        </div>
      )}

      {selectedSfgForGlobal && (
        <GlobalSFGActionModal
          sfg={selectedSfgForGlobal}
          onClose={() => setSelectedSfgForGlobal(null)}
          onComplete={() => fetchSfgs()}
        />
      )}
    </div>
  );
}
