"use client";

import { useState, useEffect } from "react";
import { X, Globe, Trash2, RefreshCw, Loader2, Search, Check } from "lucide-react";
import { toast } from "react-hot-toast";

interface SFG {
  id: string;
  sfgCode: string;
  recipeName: string;
}

export default function GlobalSFGActionModal({ 
  sfg, 
  onClose, 
  onComplete 
}: { 
  sfg: SFG; 
  onClose: () => void;
  onComplete: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [usageCount, setUsageCount] = useState<number | null>(null);
  const [operation, setOperation] = useState<"REMOVE" | "REPLACE" | null>(null);
  
  // Replace logic
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SFG[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedNewSfg, setSelectedNewSfg] = useState<SFG | null>(null);
  const [newPartName, setNewPartName] = useState("");

  useEffect(() => {
    // Fetch usage count
    fetch(`/api/parts/search?sfgCode=${sfg.sfgCode}`)
      .then(res => res.json())
      .then(data => setUsageCount(data.length))
      .catch(() => setUsageCount(0));
  }, [sfg.sfgCode]);

  useEffect(() => {
    if (searchQuery.length < 2) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/sfg?simple=true`);
        const data = await res.json();
        const filtered = data.filter((item: SFG) => 
          (item.sfgCode.toLowerCase().includes(searchQuery.toLowerCase()) || 
           item.recipeName.toLowerCase().includes(searchQuery.toLowerCase())) &&
          item.sfgCode !== sfg.sfgCode
        );
        setSearchResults(filtered);
      } catch (e) { console.error(e); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, sfg.sfgCode]);

  const handleGlobalOperation = async () => {
    if (!operation) return;
    if (operation === "REPLACE" && !selectedNewSfg) {
      toast.error("Please select a replacement SFG");
      return;
    }

    const confirmMsg = operation === "REMOVE" 
      ? `Are you sure you want to REMOVE "${sfg.sfgCode}" from ALL ${usageCount} sub-assembly BOMs? This cannot be undone.`
      : `Are you sure you want to REPLACE "${sfg.sfgCode}" with "${selectedNewSfg?.sfgCode}" in ALL ${usageCount} sub-assembly BOMs?`;

    if (!confirm(confirmMsg)) return;

    setLoading(true);
    try {
      const res = await fetch("/api/boms/global-operation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation,
          targetSfgCode: sfg.sfgCode,
          newSfgCode: selectedNewSfg?.sfgCode,
          newPartName: newPartName,
        }),
      });

      if (!res.ok) throw new Error("Operation failed");
      const result = await res.json();
      
      toast.success(`Successfully updated ${result.count} BOMs!`);
      
      // Auto-trigger report download
      const reportRes = await fetch("/api/boms/global-operation/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation,
          targetSfgCode: sfg.sfgCode,
          newSfgCode: selectedNewSfg?.sfgCode,
          newPartName: newPartName,
          affectedBoms: result.affectedBoms
        }),
      });

      if (reportRes.ok) {
        const blob = await reportRes.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Change_Report_${sfg.sfgCode}.xlsx`;
        a.click();
        toast.success("Change report downloaded!");
      }

      onComplete();
      onClose();
    } catch (error) {
      toast.error("Error: Failed to perform global operation.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between bg-blue-600/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 flex items-center justify-center text-blue-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white">Global SFG Actions</h2>
              <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">{sfg.sfgCode}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-gray-800/50 rounded-2xl p-4 border border-gray-700/50">
            <p className="text-gray-400 text-sm">
              This SFG is currently used as a part in <span className="text-blue-400 font-bold">{usageCount ?? "..."}</span> Sub-Assembly BOMs.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => setOperation("REMOVE")}
              className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-3 ${
                operation === "REMOVE" 
                ? "bg-red-600/10 border-red-500/50 text-red-400 shadow-lg shadow-red-600/10" 
                : "bg-gray-800/30 border-gray-700 text-gray-500 hover:border-red-500/30 hover:text-red-400"
              }`}
            >
              <Trash2 className="w-6 h-6" />
              <span className="text-xs font-bold uppercase tracking-widest">Global Remove</span>
            </button>
            <button
              onClick={() => setOperation("REPLACE")}
              className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-3 ${
                operation === "REPLACE" 
                ? "bg-blue-600/10 border-blue-500/50 text-blue-400 shadow-lg shadow-blue-600/10" 
                : "bg-gray-800/30 border-gray-700 text-gray-500 hover:border-blue-500/30 hover:text-blue-400"
              }`}
            >
              <RefreshCw className="w-6 h-6" />
              <span className="text-xs font-bold uppercase tracking-widest">Global Replace</span>
            </button>
          </div>

          {operation === "REPLACE" && (
            <div className="space-y-4 animate-in slide-in-from-top-4 duration-300">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  className="input-base w-full pl-10 py-2.5 text-sm"
                  placeholder="Search replacement SFG..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searching && <Loader2 className="w-4 h-4 text-blue-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />}
              </div>

              {searchResults.length > 0 && (
                <div className="max-h-40 overflow-y-auto space-y-2 pr-2 scrollbar-thin">
                  {searchResults.map(item => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSelectedNewSfg(item);
                        setNewPartName(item.recipeName);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between group ${
                        selectedNewSfg?.id === item.id 
                        ? "bg-blue-600/10 border-blue-500/50" 
                        : "bg-gray-800/50 border-gray-700 hover:border-blue-500/30"
                      }`}
                    >
                      <div>
                        <p className={`text-sm font-bold ${selectedNewSfg?.id === item.id ? "text-blue-400" : "text-white group-hover:text-blue-400"}`}>{item.recipeName}</p>
                        <p className="text-[10px] text-gray-500">{item.sfgCode}</p>
                      </div>
                      {selectedNewSfg?.id === item.id && <Check className="w-4 h-4 text-blue-400" />}
                    </button>
                  ))}
                </div>
              )}

              {selectedNewSfg && (
                <div className="space-y-3 pt-4 border-t border-gray-800 animate-in fade-in slide-in-from-top-2">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">New Part Name</label>
                  <input
                    className="input-base w-full py-2.5 text-sm bg-blue-500/5 border-blue-500/20 text-blue-400 font-bold"
                    placeholder="Enter new part name..."
                    value={newPartName}
                    onChange={(e) => setNewPartName(e.target.value)}
                  />
                  <p className="text-[10px] text-gray-600 italic">This will update the part name in all affected BOMs.</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-gray-800/30 border-t border-gray-800 flex gap-3">
          <button onClick={onClose} className="flex-1 btn-ghost py-3 font-bold rounded-xl">Cancel</button>
          <button
            onClick={handleGlobalOperation}
            disabled={loading || !operation || (operation === "REPLACE" && !selectedNewSfg)}
            className={`flex-[2] py-3 font-bold rounded-xl flex items-center justify-center gap-2 transition-all ${
              operation === "REMOVE" 
              ? "bg-red-600 hover:bg-red-500 text-white" 
              : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20"
            } disabled:opacity-50`}
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
            {operation === "REMOVE" ? "Remove from ALL BOMs" : "Replace in ALL BOMs"}
          </button>
        </div>
      </div>
    </div>
  );
}
