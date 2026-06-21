"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Plus, Search, FileUp, Download, Trash2, Package, Check, X, Pencil } from "lucide-react";
import ExcelJS from "exceljs";
import { toast } from "react-hot-toast";
import DeleteRMButton from "@/components/DeleteRMButton";

interface RawMaterial {
  id: string;
  itemCode: string;
  name: string;
  uom: string;
  rate: number;
}

interface EditState {
  itemCode: string;
  field: "name" | "uom" | "rate";
  value: string;
}

export default function RawMaterialListClient({ isSuperUser }: { isSuperUser: boolean }) {
  const [items, setItems] = useState<RawMaterial[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchItems(); }, []);

  // Auto-focus edit input
  useEffect(() => {
    if (edit && inputRef.current) inputRef.current.focus();
  }, [edit]);

  const fetchItems = async () => {
    try {
      const res = await fetch("/api/raw-materials");
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Failed to fetch Raw Materials");
    } finally {
      setLoading(false);
    }
  };

  // ── Inline edit helpers ────────────────────────────────────────────────────
  const startEdit = (itemCode: string, field: EditState["field"], current: string | number) => {
    if (!isSuperUser) return;
    setEdit({ itemCode, field, value: String(current) });
  };

  const cancelEdit = () => setEdit(null);

  const commitEdit = useCallback(async () => {
    if (!edit || saving) return;
    const { itemCode, field, value } = edit;
    const item = items.find(i => i.itemCode === itemCode);
    if (!item) return;

    // No-op if nothing changed
    if (String(item[field]) === value.trim()) { setEdit(null); return; }

    setSaving(true);
    try {
      const res = await fetch(`/api/raw-materials/${encodeURIComponent(itemCode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: field === "rate" ? parseFloat(value) || 0 : value.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");

      // Optimistically update local state
      setItems(prev => prev.map(i => i.itemCode === itemCode ? { ...i, [field]: data[field] } : i));
      toast.success(`${field.charAt(0).toUpperCase() + field.slice(1)} updated`);
      setEdit(null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }, [edit, saving, items]);

  // Commit on Enter, cancel on Escape
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter")  { e.preventDefault(); commitEdit(); }
    if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
  };

  // ── Excel import / export ─────────────────────────────────────────────────
  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) throw new Error("Could not read worksheet");

      const importedItems: any[] = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const itemCode = row.getCell(1).value?.toString()?.trim();
        const name = row.getCell(2).value?.toString()?.trim();
        const uom = row.getCell(3).value?.toString()?.trim();
        const rate = row.getCell(4).value;
        if (itemCode && name) {
          importedItems.push({ itemCode, name, uom: uom || "KG", rate: parseFloat(rate?.toString() || "0") });
        }
      });

      const res = await fetch("/api/raw-materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawMaterials: importedItems }),
      });
      if (!res.ok) throw new Error("Failed to upload items");
      toast.success(`Successfully imported ${importedItems.length} items`);
      fetchItems();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const handlePriceUpdate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) throw new Error("Could not read worksheet");

      const updates: any[] = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const itemCode = row.getCell(1).value?.toString()?.trim();
        const rate = row.getCell(2).value;
        if (itemCode) updates.push({ itemCode, rate: parseFloat(rate?.toString() || "0") });
      });

      const res = await fetch("/api/raw-materials/bulk-update-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update prices");
      toast.success(`Updated prices for ${updates.length} items`);
      fetchItems();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const downloadTemplate = () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("RM Template");
    sheet.addRow(["Item Code", "Material Name", "UOM", "Rate"]);
    sheet.addRow(["ITM001", "HIPS Sheet", "KG", 150.50]);
    sheet.getRow(1).font = { bold: true };
    workbook.xlsx.writeBuffer().then(buffer => {
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
      a.download = "Raw_Material_Master_Template.xlsx"; a.click();
    });
  };

  const downloadPriceTemplate = () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Price Update Template");
    sheet.addRow(["Item Code", "New Rate"]);
    sheet.addRow(["ITM001", 160.75]);
    sheet.getRow(1).font = { bold: true };
    workbook.xlsx.writeBuffer().then(buffer => {
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
      a.download = "Price_Update_Template.xlsx"; a.click();
    });
  };

  // ── Selection ────────────────────────────────────────────────────────────
  const filteredItems = items.filter(item =>
    item.itemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleSelect = (itemCode: string) => {
    const next = new Set(selectedItems);
    next.has(itemCode) ? next.delete(itemCode) : next.add(itemCode);
    setSelectedItems(next);
  };

  const toggleSelectAll = () => {
    if (selectedItems.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(filteredItems.map(i => i.itemCode)));
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Delete ${selectedItems.size} materials? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/raw-materials/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemCodes: Array.from(selectedItems) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete");
      toast.success(`Deleted ${data.count} items.${data.skippedCount > 0 ? ` ${data.skippedCount} skipped (used in SFG recipes).` : ""}`);
      setSelectedItems(new Set());
      fetchItems();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  // ── Render an editable cell ───────────────────────────────────────────────
  const EditableCell = ({
    itemCode, field, value, className = "", align = "left",
  }: {
    itemCode: string; field: EditState["field"]; value: string | number; className?: string; align?: "left" | "center" | "right";
  }) => {
    const isEditing = edit?.itemCode === itemCode && edit.field === field;

    if (isEditing) {
      return (
        <div className={`flex items-center gap-1 ${align === "center" ? "justify-center" : align === "right" ? "justify-end" : ""}`}>
          <input
            ref={inputRef}
            type={field === "rate" ? "number" : "text"}
            step={field === "rate" ? "0.01" : undefined}
            value={edit.value}
            onChange={e => setEdit(prev => prev ? { ...prev, value: e.target.value } : null)}
            onKeyDown={handleKeyDown}
            onBlur={commitEdit}
            className="w-full max-w-[120px] bg-gray-800 border border-blue-500 rounded-lg px-2 py-1 text-white text-sm outline-none ring-1 ring-blue-500"
          />
          <button onClick={commitEdit} disabled={saving}
            className="p-1 text-emerald-400 hover:text-emerald-300 transition-colors">
            <Check className="w-3.5 h-3.5" />
          </button>
          <button onClick={cancelEdit}
            className="p-1 text-red-400 hover:text-red-300 transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    return (
      <span
        onClick={() => isSuperUser && startEdit(itemCode, field, value)}
        className={`${className} ${isSuperUser ? "cursor-pointer group-hover:underline decoration-dotted underline-offset-2" : ""} inline-flex items-center gap-1`}
        title={isSuperUser ? `Click to edit ${field}` : undefined}
      >
        {field === "rate"
          ? (Number(value) > 0 ? Number(value).toFixed(2) : <span className="text-gray-600 italic text-xs">No rate</span>)
          : value}
        {isSuperUser && (
          <Pencil className="w-2.5 h-2.5 opacity-0 group-hover:opacity-40 transition-opacity" />
        )}
      </span>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-10 max-w-6xl mx-auto min-h-screen">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-12">
        <div>
          <h1 className="text-5xl font-black text-white tracking-tighter mb-3">
            Raw Material Library
          </h1>
          <p className="text-gray-500 font-medium text-lg italic">
            {isSuperUser ? "Click any Name, UOM or Rate cell to edit inline." : "Centralized master list of items, codes and UOMs"}
          </p>
        </div>
        <div className="flex gap-4 flex-wrap">
          {isSuperUser && selectedItems.size > 0 && (
            <button
              onClick={handleBulkDelete}
              disabled={deleting}
              className="flex items-center gap-3 px-6 py-4 bg-red-600/10 text-red-500 rounded-2xl font-bold hover:bg-red-600 hover:text-white transition-all border border-red-500/20 shadow-xl disabled:opacity-50"
            >
              <Trash2 className="w-5 h-5" />
              Delete {selectedItems.size} Selected
            </button>
          )}
          <button
            onClick={downloadPriceTemplate}
            className="flex items-center gap-3 px-6 py-4 bg-emerald-950 text-emerald-400 rounded-2xl font-bold hover:bg-emerald-900 transition-all border border-emerald-800 shadow-xl"
          >
            <Download className="w-5 h-5" />
            Price Template
          </button>
          <label className="flex items-center gap-3 px-6 py-4 bg-emerald-600 text-white rounded-2xl font-black text-sm hover:bg-emerald-700 transition-all shadow-2xl shadow-emerald-500/20 cursor-pointer hover:-translate-y-1 active:scale-95">
            <FileUp className="w-5 h-5" />
            {importing ? "Updating..." : "Update Prices"}
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handlePriceUpdate} disabled={importing} />
          </label>
          <button
            onClick={downloadTemplate}
            className="flex items-center gap-3 px-6 py-4 bg-gray-900 text-gray-400 rounded-2xl font-bold hover:bg-gray-800 hover:text-white transition-all border border-gray-800 shadow-xl"
          >
            <Download className="w-5 h-5" />
            Full Template
          </button>
          <label className="flex items-center gap-3 px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black text-lg hover:bg-indigo-700 transition-all shadow-2xl shadow-indigo-500/20 cursor-pointer hover:-translate-y-1 active:scale-95">
            <FileUp className="w-6 h-6" />
            {importing ? "Importing..." : "Upload Master"}
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelImport} disabled={importing} />
          </label>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-12 group">
        <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
          <Search className="w-7 h-7 text-gray-600 group-focus-within:text-indigo-500 transition-colors" />
        </div>
        <input
          type="text"
          placeholder="Search by Item Code or Material Name..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="w-full pl-16 pr-8 py-6 bg-gray-900 text-white rounded-[2.5rem] border-2 border-gray-800 focus:border-indigo-500 focus:ring-8 focus:ring-indigo-500/5 outline-none transition-all text-xl font-bold placeholder:text-gray-700 shadow-2xl"
        />
      </div>

      {/* Inline editing hint for Superuser */}
      {isSuperUser && (
        <div className="mb-6 flex items-center gap-2 text-xs text-gray-500 bg-gray-900/50 border border-gray-800 rounded-xl px-4 py-2 w-fit">
          <Pencil className="w-3 h-3 text-blue-400" />
          Click any <span className="text-blue-400 font-bold">Name</span>,{" "}
          <span className="text-blue-400 font-bold">UOM</span>, or{" "}
          <span className="text-emerald-400 font-bold">Rate</span> cell to edit inline.
          Press <kbd className="bg-gray-800 border border-gray-700 rounded px-1 py-0.5 font-mono">Enter</kbd> to save,{" "}
          <kbd className="bg-gray-800 border border-gray-700 rounded px-1 py-0.5 font-mono">Esc</kbd> to cancel.
        </div>
      )}

      {/* Table */}
      <div className="bg-gray-900/50 backdrop-blur-3xl rounded-[3rem] border border-gray-800 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-950/50 border-b border-gray-800">
              {isSuperUser && (
                <th className="px-10 py-6 text-left">
                  <input
                    type="checkbox"
                    checked={selectedItems.size === filteredItems.length && filteredItems.length > 0}
                    onChange={toggleSelectAll}
                    className="w-5 h-5 rounded border-gray-700 bg-gray-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>
              )}
              <th className="px-10 py-6 text-left text-xs font-black text-gray-500 uppercase tracking-[0.2em]">Item Code</th>
              <th className="px-10 py-6 text-left text-xs font-black text-gray-500 uppercase tracking-[0.2em]">Material Name</th>
              <th className="px-10 py-6 text-left text-xs font-black text-gray-500 uppercase tracking-[0.2em]">UOM</th>
              <th className="px-10 py-6 text-center text-xs font-black text-gray-500 uppercase tracking-[0.2em]">
                Rate {isSuperUser && <span className="text-indigo-500 normal-case font-normal">(editable)</span>}
              </th>
              {isSuperUser && <th className="px-10 py-6 text-right text-xs font-black text-gray-500 uppercase tracking-[0.2em]">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/30">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-10 py-20 text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 mx-auto mb-4" />
                  <p className="text-gray-600 font-bold tracking-widest uppercase text-[10px]">Fetching Data...</p>
                </td>
              </tr>
            ) : filteredItems.map(item => (
              <tr
                key={item.id}
                className={`hover:bg-indigo-500/5 transition-all group ${selectedItems.has(item.itemCode) ? "bg-indigo-500/5" : ""}`}
              >
                {isSuperUser && (
                  <td className="px-10 py-5">
                    <input
                      type="checkbox"
                      checked={selectedItems.has(item.itemCode)}
                      onChange={() => toggleSelect(item.itemCode)}
                      className="w-5 h-5 rounded border-gray-700 bg-gray-900 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </td>
                )}

                {/* Item Code — not editable */}
                <td className="px-10 py-5">
                  <div className="flex items-center gap-4">
                    <div className={`w-2 h-2 rounded-full bg-indigo-500 transition-opacity ${selectedItems.has(item.itemCode) ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`} />
                    <span className="font-mono text-indigo-400 font-black text-lg tracking-wider">{item.itemCode}</span>
                  </div>
                </td>

                {/* Name — editable */}
                <td className="px-10 py-5 font-bold text-gray-200 group-hover:text-white transition-colors">
                  <EditableCell itemCode={item.itemCode} field="name" value={item.name} className="text-gray-200" />
                </td>

                {/* UOM — editable */}
                <td className="px-10 py-5">
                  <EditableCell
                    itemCode={item.itemCode}
                    field="uom"
                    value={item.uom}
                    className="px-4 py-1.5 bg-gray-950 text-gray-500 rounded-full font-black text-[10px] uppercase tracking-widest border border-gray-800"
                  />
                </td>

                {/* Rate — editable, highlighted */}
                <td className="px-10 py-5 text-center">
                  <EditableCell
                    itemCode={item.itemCode}
                    field="rate"
                    value={item.rate}
                    align="center"
                    className={`font-bold text-lg ${item.rate > 0 ? "text-emerald-400" : "text-gray-600"}`}
                  />
                </td>

                {isSuperUser && (
                  <td className="px-10 py-5 text-right">
                    <DeleteRMButton itemCode={item.itemCode} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {!loading && filteredItems.length === 0 && (
          <div className="p-32 text-center">
            <div className="bg-gray-950 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-gray-800 shadow-2xl">
              <Package className="w-12 h-12 text-gray-800" />
            </div>
            <h3 className="text-2xl font-black text-white mb-2">Library is Empty</h3>
            <p className="text-gray-600 font-medium">Upload an Excel master list to populate your materials.</p>
          </div>
        )}
      </div>
    </div>
  );
}
