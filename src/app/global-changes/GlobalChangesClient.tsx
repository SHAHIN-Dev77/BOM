"use client";

import { useState, useEffect } from "react";
import { Globe, Search, Loader2, X, RefreshCw, Trash2, Check } from "lucide-react";
import { toast } from "react-hot-toast";

interface SFG {
  id: string;
  sfgCode: string;
  recipeName: string;
  originalRecipeName?: string;
  usageCount?: number;
}

export default function GlobalChangesClient() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SFG[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedSfg, setSelectedSfg] = useState<SFG | null>(null);
  const [searchType, setSearchType] = useState<"SFG" | "PART">("SFG");

  // Modal state (inline)
  const [operation, setOperation] = useState<"REMOVE" | "REPLACE" | null>(null);
  const [replaceQuery, setReplaceQuery] = useState("");
  const [replaceResults, setReplaceResults] = useState<SFG[]>([]);
  const [replaceSearching, setReplaceSearching] = useState(false);
  const [selectedNewSfg, setSelectedNewSfg] = useState<SFG | null>(null);
  const [usageCount, setUsageCount] = useState<number | null>(null);
  const [newPartName, setNewPartName] = useState("");
  const [executing, setExecuting] = useState(false);
  const [seriesList, setSeriesList] = useState<string[]>([]);
  const [selectedSeries, setSelectedSeries] = useState<string[]>([]);

  // Fetch series list
  useEffect(() => {
    fetch("/api/series")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setSeriesList(data.map((s: any) => s.name));
      });
  }, []);

  // Search the SFG library
  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        if (searchType === "SFG") {
          const res = await fetch(`/api/sfg?simple=true`);
          const data = await res.json();
          if (Array.isArray(data)) {
            setResults(data.filter((s: SFG) =>
              s.sfgCode.toLowerCase().includes(query.toLowerCase()) ||
              s.recipeName.toLowerCase().includes(query.toLowerCase())
            ).slice(0, 10));
          }
        } else {
          const res = await fetch(`/api/parts/search?q=${encodeURIComponent(query)}`);
          const data = await res.json();
          if (Array.isArray(data)) {
            // Deduplicate by sfgCode
            const seen = new Set();
            const uniqueResults: SFG[] = [];
            data.forEach((p: any) => {
              if (p.sfgCode && !seen.has(p.sfgCode)) {
                seen.add(p.sfgCode);
                uniqueResults.push({
                  id: p.id,
                  sfgCode: p.sfgCode,
                  recipeName: p.partName, // This is the Part Name
                  originalRecipeName: p.sfg?.recipeName || "", // Store the recipe name too
                  usageCount: p.usageCount || 0
                });
              }
            });
            setResults(uniqueResults.slice(0, 10));
          }
        }
      } catch {}
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [query, searchType]);

  // Fetch usage count when SFG or Series selection changes
  useEffect(() => {
    if (!selectedSfg) { setUsageCount(null); return; }
    const seriesParam = selectedSeries.length > 0 ? `&series=${selectedSeries.join(",")}` : "";
    fetch(`/api/parts/search?sfgCode=${selectedSfg.sfgCode}${seriesParam}`)
      .then(r => r.json())
      .then(d => setUsageCount(Array.isArray(d) ? d.length : 0))
      .catch(() => setUsageCount(0));
  }, [selectedSfg, selectedSeries]);

  // Search replacements
  useEffect(() => {
    if (!selectedSfg || replaceQuery.length < 2) { setReplaceResults([]); return; }
    const t = setTimeout(async () => {
      setReplaceSearching(true);
      try {
        const res = await fetch(`/api/sfg?simple=true`);
        const data = await res.json();
        if (Array.isArray(data)) {
          setReplaceResults(data.filter((s: SFG) =>
            s.sfgCode !== selectedSfg.sfgCode &&
            (s.sfgCode.toLowerCase().includes(replaceQuery.toLowerCase()) ||
             s.recipeName.toLowerCase().includes(replaceQuery.toLowerCase()))
          ).slice(0, 10));
        }
      } catch {}
      finally { setReplaceSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [replaceQuery, selectedSfg]);

  const reset = () => {
    setSelectedSfg(null);
    setOperation(null);
    setSelectedNewSfg(null);
    setReplaceQuery("");
    setReplaceResults([]);
    setUsageCount(null);
    setNewPartName("");
    setQuery("");
    setResults([]);
    setSelectedSeries([]);
  };

  const handleExecute = async () => {
    if (!selectedSfg || !operation) return;
    if (operation === "REPLACE" && !selectedNewSfg) {
      toast.error("Please select a replacement SFG");
      return;
    }
    const confirmMsg = operation === "REMOVE"
      ? `REMOVE "${selectedSfg.sfgCode}" from ALL ${usageCount} Sub-Assembly BOMs?`
      : `REPLACE "${selectedSfg.sfgCode}" with "${selectedNewSfg?.sfgCode}" in ALL ${usageCount} BOMs?`;
    if (!confirm(confirmMsg)) return;

    setExecuting(true);
    try {
      const res = await fetch("/api/boms/global-operation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation,
          targetSfgCode: selectedSfg.sfgCode,
          newSfgCode: selectedNewSfg?.sfgCode,
          newPartName: newPartName,
          allowedSeries: selectedSeries,
        }),
      });
      if (!res.ok) throw new Error("Operation failed");
      const result = await res.json();
      toast.success(`Successfully updated ${result.count} BOMs!`);

      // Auto-download report
      const reportRes = await fetch("/api/boms/global-operation/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation,
          targetSfgCode: selectedSfg.sfgCode,
          newSfgCode: selectedNewSfg?.sfgCode,
          affectedBoms: result.affectedBoms,
        }),
      });
      if (reportRes.ok) {
        const blob = await reportRes.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Change_Report_${selectedSfg.sfgCode}.xlsx`;
        a.click();
        toast.success("Change report downloaded!");
      }
      reset();
    } catch {
      toast.error("Failed to perform global operation.");
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="p-10 max-w-[900px] mx-auto min-h-screen">
      {/* Header */}
      <div className="mb-12">
        <div className="flex items-center gap-4 mb-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/20 flex items-center justify-center">
            <Globe className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h1 className="text-4xl font-black text-white tracking-tighter">Global Operations</h1>
            <p className="text-gray-500 font-medium italic text-sm">Apply cross-BOM changes to Sub-Assembly components</p>
          </div>
        </div>
      </div>
      {/* Series Filter - Always Visible */}
      <div className="bg-gray-900/50 backdrop-blur-xl rounded-3xl border border-gray-800 p-8 shadow-2xl mb-8">
        <h2 className="text-white font-bold text-lg mb-4 flex items-center gap-2">
          Target Series Filter
          <span className="text-xs font-normal text-gray-500 italic">(Target specific series or all)</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedSeries([])}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
              selectedSeries.length === 0 
              ? "bg-blue-600 border-blue-500 text-white" 
              : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
            }`}
          >
            All Series
          </button>
          {seriesList.map(s => (
            <button
              key={s}
              onClick={() => {
                setSelectedSeries(prev => 
                  prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
                );
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                selectedSeries.includes(s)
                ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20"
                : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        {selectedSeries.length > 0 && (
          <p className="mt-4 text-[10px] text-indigo-400 font-bold uppercase tracking-widest">
            Currently Targeting: {selectedSeries.join(", ")}
          </p>
        )}
      </div>

       {!selectedSfg ? (
        /* Step 1: Search for an SFG */
        <div className="bg-gray-900/50 backdrop-blur-xl rounded-3xl border border-gray-800 p-8 shadow-2xl">
          <h2 className="text-white font-bold text-lg mb-2">Step 1 — Find Target Component</h2>
          <p className="text-gray-500 text-sm mb-6">Select your search target and find the component to modify globally.</p>
          
          <div className="flex p-1 bg-gray-950 rounded-xl mb-6 border border-gray-800">
            <button
              onClick={() => { setSearchType("SFG"); setResults([]); setQuery(""); }}
              className={`flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${
                searchType === "SFG" ? "bg-blue-600 text-white shadow-lg" : "text-gray-600 hover:text-gray-400"
              }`}
            >
              Search by SFG
            </button>
            <button
              onClick={() => { setSearchType("PART"); setResults([]); setQuery(""); }}
              className={`flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${
                searchType === "PART" ? "bg-indigo-600 text-white shadow-lg" : "text-gray-600 hover:text-gray-400"
              }`}
            >
              Search by Part Name
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-600" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="e.g. R10001 or Cabinet Liner..."
              className="w-full pl-12 pr-12 py-4 bg-gray-950 text-white rounded-2xl border border-gray-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium placeholder:text-gray-700"
            />
            {searching && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 animate-spin" />}
          </div>

          {results.length > 0 && (
            <div className="mt-4 space-y-2">
              {results.map(sfg => (
                <button
                  key={sfg.id}
                  onClick={() => { setSelectedSfg(sfg); setQuery(""); setResults([]); }}
                  className="w-full text-left px-5 py-4 bg-gray-800/50 hover:bg-blue-600/10 border border-gray-700 hover:border-blue-500/30 rounded-2xl transition-all flex items-center justify-between group"
                >
                  <div>
                    <p className="text-white font-bold group-hover:text-blue-400 transition-colors">
                      {sfg.recipeName}
                    </p>
                    {sfg.originalRecipeName && (
                      <p className="text-gray-500 text-[10px] italic">
                        Recipe: {sfg.originalRecipeName}
                      </p>
                    )}
                    <p className="text-indigo-400 font-mono text-[10px] mt-0.5 flex items-center gap-2">
                      <span className="opacity-50 uppercase tracking-widest text-[8px] font-black">{searchType === "PART" ? "Linked SFG" : "SFG Code"}</span>
                      {sfg.sfgCode}
                    </p>
                    {sfg.usageCount !== undefined && (
                      <p className="text-gray-500 text-[10px] mt-1 italic">
                        Found in <span className="text-blue-400 font-bold">{sfg.usageCount}</span> BOMs
                      </p>
                    )}
                  </div>
                  <Search className="w-4 h-4 text-gray-600 group-hover:text-blue-400 transition-colors" />
                </button>
              ))}
            </div>
          )}
          {query.length >= 2 && !searching && results.length === 0 && (
            <p className="mt-4 text-center text-gray-600 text-sm py-8">No {searchType === "SFG" ? "SFG items" : "Parts"} found matching your search.</p>
          )}
        </div>
      ) : (
        /* Step 2: Choose operation */
        <div className="space-y-6">
          {/* Selected SFG card */}
          <div className="bg-blue-600/10 border border-blue-500/20 rounded-3xl p-6 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-blue-600/20 flex items-center justify-center">
                <Globe className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">{searchType === "PART" ? "Target Part" : "Target SFG Component"}</p>
                <p className="text-white font-bold text-lg">{selectedSfg.recipeName}</p>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-indigo-400 font-mono text-xs">{selectedSfg.sfgCode}</span>
                  {usageCount !== null && (
                    <span className="text-xs text-gray-500">
                      Used in <span className="text-blue-400 font-bold">{usageCount}</span> Sub-Assembly BOMs
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button onClick={reset} className="p-2 text-gray-500 hover:text-white hover:bg-gray-800 rounded-xl transition-all">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Operation select */}
          <div className="bg-gray-900/50 backdrop-blur-xl rounded-3xl border border-gray-800 p-8 shadow-2xl">
            <h2 className="text-white font-bold text-lg mb-6">Step 2 — Choose Operation</h2>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <button
                onClick={() => { setOperation("REMOVE"); setSelectedNewSfg(null); }}
                className={`p-6 rounded-2xl border transition-all flex flex-col items-center gap-3 ${
                  operation === "REMOVE"
                  ? "bg-red-600/10 border-red-500/40 text-red-400"
                  : "bg-gray-800/30 border-gray-700 text-gray-500 hover:border-red-500/30 hover:text-red-400"
                }`}
              >
                <Trash2 className="w-7 h-7" />
                <span className="text-sm font-bold uppercase tracking-widest">Global Remove</span>
                <p className="text-xs text-center opacity-60">Remove this SFG from all Sub-Assembly BOMs</p>
              </button>
              <button
                onClick={() => setOperation("REPLACE")}
                className={`p-6 rounded-2xl border transition-all flex flex-col items-center gap-3 ${
                  operation === "REPLACE"
                  ? "bg-blue-600/10 border-blue-500/40 text-blue-400"
                  : "bg-gray-800/30 border-gray-700 text-gray-500 hover:border-blue-500/30 hover:text-blue-400"
                }`}
              >
                <RefreshCw className="w-7 h-7" />
                <span className="text-sm font-bold uppercase tracking-widest">Global Replace</span>
                <p className="text-xs text-center opacity-60">Swap this SFG with another in all BOMs</p>
              </button>
            </div>

            {operation === "REPLACE" && (
              <div className="space-y-3 animate-in slide-in-from-top-4 duration-300">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Search Replacement SFG</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" />
                  <input
                    type="text"
                    value={replaceQuery}
                    onChange={e => { setReplaceQuery(e.target.value); setSelectedNewSfg(null); }}
                    placeholder="Search replacement..."
                    className="w-full pl-10 pr-10 py-3 bg-gray-950 text-white rounded-xl border border-gray-800 focus:border-blue-500 outline-none transition-all text-sm placeholder:text-gray-700"
                  />
                  {replaceSearching && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-500 animate-spin" />}
                </div>
                {replaceResults.length > 0 && (
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {replaceResults.map(item => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setSelectedNewSfg(item);
                          setNewPartName(item.recipeName);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-xl border transition-all flex items-center justify-between ${
                          selectedNewSfg?.id === item.id
                          ? "bg-blue-600/10 border-blue-500/40"
                          : "bg-gray-800/50 border-gray-700 hover:border-blue-500/20"
                        }`}
                      >
                        <div>
                          <p className={`text-sm font-bold ${selectedNewSfg?.id === item.id ? "text-blue-400" : "text-white"}`}>{item.recipeName}</p>
                          <p className="text-[10px] text-gray-500 font-mono">{item.sfgCode}</p>
                        </div>
                        {selectedNewSfg?.id === item.id && <Check className="w-4 h-4 text-blue-400" />}
                      </button>
                    ))}
                  </div>
                )}
                {selectedNewSfg && (
                  <div className="bg-blue-600/10 border border-blue-500/30 rounded-xl px-4 py-3 flex items-center gap-2">
                    <Check className="w-4 h-4 text-blue-400 shrink-0" />
                    <p className="text-blue-400 text-sm font-bold">Replacing with: <span className="text-white">{selectedNewSfg.recipeName}</span> ({selectedNewSfg.sfgCode})</p>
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

            {operation && (
              <div className="flex gap-3 mt-6 pt-6 border-t border-gray-800">
                <button
                  onClick={reset}
                  className="flex-1 py-3 rounded-xl border border-gray-700 text-gray-400 hover:text-white hover:bg-gray-800 font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExecute}
                  disabled={executing || (operation === "REPLACE" && !selectedNewSfg)}
                  className={`flex-[2] py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                    operation === "REMOVE"
                    ? "bg-red-600 hover:bg-red-500 text-white"
                    : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20"
                  }`}
                >
                  {executing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
                  {operation === "REMOVE" ? "Remove from ALL BOMs" : "Replace in ALL BOMs"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
