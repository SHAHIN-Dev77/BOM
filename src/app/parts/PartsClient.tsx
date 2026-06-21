"use client";

import React, { useState } from "react";
import { Layers, User, Search, ChevronDown, ChevronRight, FileUp, Download, Pencil } from "lucide-react";
import Link from "next/link";
import DeletePartButton from "@/components/DeletePartButton";
import ExcelJS from "exceljs";
import { toast } from "react-hot-toast";

type PartType = any; 

export default function PartsClient({ initialParts, isSuperUser }: { initialParts: PartType[], isSuperUser: boolean }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterSeries, setFilterSeries] = useState("");
  const [filterVersion, setFilterVersion] = useState("");
  const [usageStatus, setUsageStatus] = useState<"ALL" | "IN_USE" | "UNASSIGNED">("ALL");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [seriesList, setSeriesList] = React.useState<string[]>([]);

  React.useEffect(() => {
    fetch("/api/series").then(res => res.json()).then(data => {
      setSeriesList(data.map((s: any) => s.name));
    });
  }, []);

  const toggleRow = (id: string) => {
    const newSet = new Set(expandedRows);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedRows(newSet);
  };

  const toggleSelect = (part: any) => {
    const newSet = new Set(selectedIds);
    const ids = part.allIds || [part.id];
    
    // Check if the first ID is in the set
    if (newSet.has(ids[0])) {
      ids.forEach((id: string) => newSet.delete(id));
    } else {
      ids.forEach((id: string) => newSet.add(id));
    }
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size >= filteredParts.length && selectedIds.size > 0) {
      setSelectedIds(new Set());
    } else {
      const allIds = filteredParts.flatMap((p: any) => p.allIds || [p.id]);
      setSelectedIds(new Set(allIds));
    }
  };

  const handleBatchDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} parts? This cannot be undone.`)) return;

    const loadingToast = toast.loading(`Deleting ${selectedIds.size} parts...`);
    try {
      const res = await fetch("/api/parts/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete parts");
      
      toast.success(data.message || "Batch delete successful!", { id: loadingToast, duration: 5000 });
      setSelectedIds(new Set());
      window.location.reload();
    } catch (e: any) {
      toast.error(e.message || "Delete failed", { id: loadingToast });
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const loadingToast = toast.loading("Processing Parts Excel...");
    try {
      const workbook = new ExcelJS.Workbook();
      const buffer = await file.arrayBuffer();
      await workbook.xlsx.load(buffer);
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new Error("Could not read worksheet");
      
      const importedParts: any[] = [];
      let currentPart: any = null;

      sheet.eachRow((row, rowNumber) => {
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
        const partSeriesValue = row.getCell(16).text?.trim() || filterSeries; // NEW: Separate Part Series
        const partVersionValue = row.getCell(17).text?.trim(); // Shshifted to 17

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
          // Check if we need to start a new part grouping
          // Grouping key now includes both series and version
          const isSamePart = currentPart && 
                            currentPart.partName === partName && 
                            currentPart.partSeries === partSeriesValue && 
                            currentPart.partVersion === partVersionValue &&
                            currentPart.category === categoryValue;

          if (!isSamePart) {
            currentPart = {
              partName,
              sfgName: sfgNameValue || partName,
              declaredHead: declaredHead || "OTHERS",
              segmentName: segmentName || "Cabinet Pre Assembly-Cabinet",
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

      if (importedParts.length === 0) throw new Error("No valid parts found in Excel");

      const res = await fetch("/api/parts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          parts: importedParts,
          defaultSeries: filterSeries,
          defaultVersion: filterVersion
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.details || errorData.error || "Failed to upload parts");
      }

      toast.success("Parts imported successfully!", { id: loadingToast });
      window.location.reload();
    } catch (e) {
      toast.error("Import failed: " + String(e), { id: loadingToast });
    } finally {
      e.target.value = "";
    }
  };

  const downloadPartTemplate = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Parts Import Template");

    const headers = [
      "Segment Name", "Declared Head", "Part Name", "SFG Name", "Part Code", "SFG Code", 
      "Item Code", "RM Name", "Material Recipe", "Qty", "Consumption", "Allowance %", 
      "UOM", "Category", "SFG Series", "Part Series", "Part Version"
    ];
    const headerRow = sheet.addRow(headers);
    headerRow.eachCell(cell => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });

    // Format numeric columns
    [9, 10, 11, 12].forEach(col => {
      sheet.getColumn(col).numFmt = col === 10 ? "0" : "0.0000";
    });

    // Sample Row
    sheet.addRow([
      "PRE-PROCESS", "PLASTIC", "Liner Case", "Liner Assembly", "P1001", "R10001", 
      "ITM001", "HIPS Sheet", 1.5, 1, 1.5, 100, "KG", "PP", "Common", "500", "V1.0"
    ]);

    // Notes row
    sheet.addRow([]);
    const noteRow = sheet.addRow(["NOTES: 'Part Version' is manual. 'SFG Version' is auto-generated from 'Category'. Grouping is by Part Name + Series + Category + Part Version."]);
    noteRow.getCell(1).font = { italic: true, color: { argb: "FFFF9800" } };
    sheet.mergeCells(`A${noteRow.number}:L${noteRow.number}`);

    sheet.columns.forEach(col => { col.width = 18; });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Parts_Import_Template.xlsx";
    a.click();
  };

  const filteredParts = initialParts.filter((part: any) => {
    // 1. Series Filter
    if (filterSeries && part.series !== filterSeries) return false;
    
    // 2. Version Filter
    if (filterVersion && !part.recipeDimension?.toLowerCase().includes(filterVersion.toLowerCase())) return false;

    // 3. Usage Status Filter
    if (usageStatus === "IN_USE" && (!part.usedInBoms || part.usedInBoms.length === 0)) return false;
    if (usageStatus === "UNASSIGNED" && part.usedInBoms && part.usedInBoms.length > 0) return false;

    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    
    // Exact text matching across common fields
    if (part.partName?.toLowerCase().includes(q)) return true;
    if (part.partCode?.toLowerCase().includes(q)) return true;
    if (part.sfgCode?.toLowerCase().includes(q)) return true;
    if (part.declaredHead?.toLowerCase().includes(q)) return true;
    if (part.segmentName?.toLowerCase().includes(q)) return true;
    
    // Search in raw materials as well
    for (const rm of part.rawMaterials || []) {
      if (rm.rawMaterialName?.toLowerCase().includes(q)) return true;
      if (rm.itemCode?.toLowerCase().includes(q)) return true;
      if (rm.sfgCode?.toLowerCase().includes(q)) return true;
    }
    
    return false;
  }).sort((a: any, b: any) => {
    if (!sortConfig) return 0;

    let aValue: any;
    let bValue: any;

    switch (sortConfig.key) {
      case 'partName': aValue = a.partName; bValue = b.partName; break;
      case 'partCode': aValue = a.partCode || ""; bValue = b.partCode || ""; break;
      case 'series': aValue = a.series || ""; bValue = b.series || ""; break;
      case 'version': aValue = a.recipeDimension || ""; bValue = b.recipeDimension || ""; break;
      case 'declaredHead': aValue = a.declaredHead || ""; bValue = b.declaredHead || ""; break;
      case 'materials': aValue = a.rawMaterials?.length || 0; bValue = b.rawMaterials?.length || 0; break;
      case 'oracle': 
        aValue = (a.rawMaterials || []).reduce((sum: number, rm: any) => sum + (Number(rm.rmConsumptionOracle) || 0), 0);
        bValue = (b.rawMaterials || []).reduce((sum: number, rm: any) => sum + (Number(rm.rmConsumptionOracle) || 0), 0);
        break;
      case 'value':
        const getVal = (p: any) => (p.rawMaterials || []).reduce((sum: number, rm: any) => {
          const rate = Number(rm.rawMaterialMaster?.rate) || 0;
          return sum + (Number(rm.rmConsumptionOracle) * rate || 0);
        }, 0);
        aValue = getVal(a);
        bValue = getVal(b);
        break;
      default: return 0;
    }

    if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }: { columnKey: string }) => {
    if (!sortConfig || sortConfig.key !== columnKey) return <ChevronDown className="w-3 h-3 opacity-20 ml-1 inline" />;
    return sortConfig.direction === 'asc' 
      ? <ChevronRight className="w-3 h-3 text-blue-500 ml-1 inline -rotate-90" />
      : <ChevronRight className="w-3 h-3 text-blue-500 ml-1 inline rotate-90" />;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Search Bar */}
      <div className="px-6 py-4 border-b border-gray-800 bg-gray-900 sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search parts by exact text (name, head, segment, item code...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-800/50 border border-gray-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all placeholder:text-gray-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <select 
              value={filterSeries}
              onChange={(e) => setFilterSeries(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-xs text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">All Series</option>
              {seriesList.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select 
              value={usageStatus}
              onChange={(e) => setUsageStatus(e.target.value as any)}
              className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-xs text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="ALL">All Usage</option>
              <option value="IN_USE">In-Use Only</option>
              <option value="UNASSIGNED">Unassigned Only</option>
            </select>
            <input 
              type="text"
              placeholder="Filter Version..."
              value={filterVersion}
              onChange={(e) => setFilterVersion(e.target.value)}
              className="w-28 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-xs text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={downloadPartTemplate}
              className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white rounded-xl text-sm font-bold cursor-pointer transition-all border border-gray-700"
            >
              <Download className="w-4 h-4" />
              Template (v2)
            </button>
            <label className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold cursor-pointer transition-all shadow-lg shadow-blue-600/20">
              <FileUp className="w-4 h-4" />
              Import Excel
              <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleExcelImport} />
            </label>
            {isSuperUser && selectedIds.size > 0 && (
              <button
                onClick={handleBatchDelete}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-red-600/20 animate-in fade-in slide-in-from-right-4"
              >
                Delete Selected ({selectedIds.size})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <table className="w-full text-left text-xs border-collapse table-fixed">
          <thead className="sticky top-0 bg-gray-900 z-10 shadow-sm">
            <tr className="border-b border-gray-800 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
              <th className="px-2 py-3 w-8">
                <input 
                  type="checkbox" 
                  checked={selectedIds.size === filteredParts.length && filteredParts.length > 0}
                  onChange={toggleSelectAll}
                  className="rounded border-gray-700 bg-gray-800 text-blue-600"
                />
              </th>
              <th className="px-2 py-3 w-8"></th>
              <th className="px-2 py-3 w-8">#</th>
              <th className="px-3 py-3 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('partName')}>
                Part Name <SortIcon columnKey="partName" />
              </th>
              <th className="px-3 py-3 w-32 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('partCode')}>
                Part Code <SortIcon columnKey="partCode" />
              </th>
              <th className="px-3 py-3 w-24 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('series')}>
                Series <SortIcon columnKey="series" />
              </th>
              <th className="px-3 py-3 w-24 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('version')}>
                Version <SortIcon columnKey="version" />
              </th>
              <th className="px-3 py-3 w-28 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('declaredHead')}>
                Declared Head <SortIcon columnKey="declaredHead" />
              </th>
              <th className="px-3 py-3 text-center w-20 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('materials')}>
                Materials <SortIcon columnKey="materials" />
              </th>
              <th className="px-3 py-3 text-center w-20">Qty</th>
              <th className="px-3 py-3 text-center w-28 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('oracle')}>
                Oracle Cons. <SortIcon columnKey="oracle" />
              </th>
              <th className="px-3 py-3 text-center w-24 cursor-pointer hover:text-blue-400 transition-colors" onClick={() => requestSort('value')}>
                Value <SortIcon columnKey="value" />
              </th>
              <th className="px-3 py-3 text-center w-20">UOM</th>
              <th className="px-3 py-3 w-28">Added By</th>
              <th className="px-3 py-3">Used In BOMs</th>
              {isSuperUser && <th className="px-3 py-3 text-right w-20">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/50">
            {filteredParts.map((part: any, index: number) => {
              const isExpanded = expandedRows.has(part.id);
              const totalQty = part.rawMaterials?.[0]?.qty ?? null;
              const recipeSum = (part.rawMaterials || []).reduce((sum: number, rm: any) => sum + (Number(rm.recipe) || 0), 0);
              const scale = recipeSum > 1.1 ? 100 : 1;
              let totalValue = 0;
              const totalOracle = (part.rawMaterials || []).reduce((sum: number, rm: any) => {
                const liveBomCons = (rm.total != null && rm.recipe != null) 
                  ? (Number(rm.total) * Number(rm.recipe) / scale)
                  : Number(rm.rmConsumptionBom);
                const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                  ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                  : Number(rm.rmConsumptionOracle);
                
                const rate = Number(rm.rawMaterialMaster?.rate) || 0;
                totalValue += (liveOracleCons || 0) * rate;
                
                return sum + (liveOracleCons || 0);
              }, 0);
              const uoms = [...new Set((part.rawMaterials || []).map((rm: any) => rm.uom).filter(Boolean))];
              return (
                <React.Fragment key={part.id}>
                  {/* Main Row */}
                  <tr className={`hover:bg-gray-800/20 transition-colors cursor-pointer ${isExpanded ? 'bg-gray-800/30' : ''}`} onClick={() => toggleRow(part.id)}>
                    <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        checked={(part.allIds || [part.id]).every((id: string) => selectedIds.has(id))}
                        onChange={() => toggleSelect(part)}
                        className="rounded border-gray-700 bg-gray-800 text-blue-600"
                      />
                    </td>
                    <td className="px-2 py-3 text-gray-500">
                      {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </td>
                    <td className="px-2 py-3 text-gray-500 font-mono text-[10px]">{index + 1}</td>
                    <td className="px-3 py-3 font-semibold text-gray-200 text-xs">{part.partName}</td>
                    <td className="px-3 py-3">
                      {part.partCode ? (
                        <span className="bg-blue-600/10 text-blue-400 px-2 py-0.5 rounded border border-blue-600/20 font-mono text-[10px]">
                          {part.partCode}
                        </span>
                      ) : "\u2014"}
                    </td>
                    <td className="px-3 py-3 text-gray-400 font-medium">
                      {part.series ? (
                        <span className="bg-gray-800 px-1.5 py-0.5 rounded text-gray-300 border border-gray-700 font-mono text-[10px]">
                          {part.series}
                        </span>
                      ) : "\u2014"}
                    </td>
                    <td className="px-3 py-3 text-gray-400 font-medium text-[10px]">{part.recipeDimension || "\u2014"}</td>
                    <td className="px-3 py-3">
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-600/10 text-blue-400 font-bold uppercase border border-blue-600/20">
                        {part.declaredHead}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="text-white font-bold bg-gray-800 px-2 py-0.5 rounded-md text-xs">
                        {part.rawMaterials?.length || 0}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {totalQty != null ? <><span className="text-white font-semibold text-xs">{totalQty}</span><span className="text-gray-500 text-[9px] ml-0.5">pcs</span></> : <span className="text-gray-600">-</span>}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="text-emerald-400 font-semibold text-xs">{totalOracle > 0 ? totalOracle.toFixed(6) : "\u2014"}</span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="text-emerald-500 font-black text-xs">{totalValue > 0 ? totalValue.toFixed(2) : "\u2014"}</span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <div className="flex flex-wrap gap-1 justify-center">
                        {uoms.slice(0, 3).map((u: any) => (
                          <span key={u} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700 uppercase font-bold">{u}</span>
                        ))}
                        {uoms.length === 0 && <span className="text-gray-600">\u2014</span>}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-gray-800 flex items-center justify-center shrink-0">
                          <User className="w-2.5 h-2.5 text-gray-400" />
                        </div>
                        <span className="text-gray-300 text-[10px] truncate max-w-[80px]">{part.addedBy?.name || part.addedBy?.hrmsId || "System"}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      {part.usedInBoms && part.usedInBoms.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {part.usedInBoms.map((bom: any) => (
                            <Link
                              key={bom.id}
                              href={`/boms/${bom.id}`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-600/10 text-emerald-400 hover:bg-emerald-600/20 transition-colors text-[9px] font-medium border border-emerald-500/20"
                            >
                              <Layers className="w-3 h-3" />
                              {bom.modelName} v{bom.version}
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-500 text-[10px] italic">Unassigned</span>
                      )}
                    </td>
                    {isSuperUser && (
                      <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/parts/edit/${part.id}`}
                            className="p-1.5 rounded-lg bg-blue-600/10 text-blue-400 hover:bg-blue-600/20 transition-colors border border-blue-500/20"
                            title="Edit Global Part"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Link>
                          <DeletePartButton partId={part.id} allIds={part.allIds} />
                        </div>
                      </td>
                    )}
                  </tr>
                  
                  {/* Expanded Sub-table */}
                  {isExpanded && (
                    <tr className="bg-gray-900/50">
                      <td colSpan={isSuperUser ? 12 : 11} className="p-0 border-b border-gray-800">
                        <div className="px-14 py-6 bg-[#0f172a]/50 shadow-inner">
                           <div className="mb-3 flex items-center justify-between">
                             <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                Raw Materials Detail
                                {part.segmentName && (
                                  <span className="ml-2 px-2 py-0.5 rounded bg-blue-600/10 text-blue-400 text-[10px] lowercase first-letter:uppercase font-normal border border-blue-500/20">
                                    Segment: {part.segmentName}
                                  </span>
                                )}
                                {part.sfgCode && (
                                  <span className="ml-2 px-2 py-0.5 rounded bg-purple-600/10 text-purple-400 text-[10px] lowercase first-letter:uppercase font-normal border border-purple-500/20">
                                    Recipe: {part.sfgName || part.sfgCode} ({part.sfgCode})
                                  </span>
                                )}
                             </h4>
                           </div>
                          
                          <div className="overflow-x-auto border border-gray-800/50 rounded-xl bg-gray-900 shadow-lg">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-gray-800/50 text-gray-500 font-bold uppercase tracking-wider bg-gray-800/30">
                                  <th className="px-4 py-3">Material Name</th>
                                  <th className="px-4 py-3">Item Code</th>
                                  <th className="px-4 py-3">SFG Code</th>
                                  <th className="px-4 py-3 text-center">Qty</th>
                                  <th className="px-4 py-3 text-center">Consumption</th>
                                  <th className="px-4 py-3 text-right">Total</th>
                                  <th className="px-4 py-3 text-center">Allowance %</th>
                                  <th className="px-4 py-3 text-center">Cons. (Oracle)</th>
                                  <th className="px-4 py-3 text-right">Value</th>
                                  <th className="px-4 py-3 text-center">UOM</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-800/30">
                                {part.rawMaterials?.map((rm: any) => {
                                  const liveBomCons = (rm.total != null && rm.recipe != null) 
                                    ? (Number(rm.total) * Number(rm.recipe) / scale)
                                    : Number(rm.rmConsumptionBom);
                                  
                                  const liveOracleCons = (liveBomCons != null && rm.allowancePercent != null)
                                    ? (liveBomCons * (Number(rm.allowancePercent) / 100))
                                    : Number(rm.rmConsumptionOracle);

                                  return (
                                  <tr key={rm.id} className="hover:bg-gray-800/30 transition-colors">
                                    <td className="px-4 py-2 font-medium text-gray-200">{rm.rawMaterialName || "—"}</td>
                                    <td className="px-4 py-2 text-gray-400 font-mono tracking-tight">{rm.itemCode || "—"}</td>
                                    <td className="px-4 py-2 text-gray-500 font-mono">{rm.sfgCode || "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-300">{rm.qty ?? "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-300">{rm.consumption ?? "—"}</td>
                                    <td className="px-4 py-2 text-right">
                                      <span className="text-emerald-400 font-bold bg-emerald-400/5 px-1.5 py-0.5 rounded border border-emerald-400/10">
                                        {rm.total ?? "—"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2 text-center text-gray-400">{rm.allowancePercent !== null ? `${rm.allowancePercent}%` : "—"}</td>
                                    <td className="px-4 py-2 text-center text-gray-300">{liveOracleCons ? liveOracleCons.toFixed(6) : "\u2014"}</td>
                                    <td className="px-4 py-2 text-right">
                                      <span className="text-emerald-500 font-bold">
                                        {liveOracleCons ? (liveOracleCons * (Number(rm.rawMaterialMaster?.rate) || 0)).toFixed(4) : "\u2014"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2 text-center text-gray-500 uppercase font-bold">{rm.uom || "—"}</td>
                                  </tr>
                                );
                                })}
                                {(!part.rawMaterials || part.rawMaterials.length === 0) && (
                                  <tr>
                                    <td colSpan={9} className="px-4 py-6 text-center text-gray-600 italic">
                                      No raw materials listed for this part.
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            {filteredParts.length === 0 && (
              <tr>
                <td colSpan={isSuperUser ? 11 : 10} className="px-6 py-12 text-center text-gray-600 italic">
                  {searchQuery ? "No parts found matching your exact search text." : "No parts have been added to the system yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
