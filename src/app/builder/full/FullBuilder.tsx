"use client";

import { useState, useEffect } from "react";
import { Search, Box, Save, ArrowLeft, Loader2, Check, Plus, Thermometer, Zap, DoorOpen, MoreHorizontal, Layout, X } from "lucide-react";
import { useRouter } from "next/navigation";

type BomMaster = {
  id: string;
  modelName: string;
  version: string;
  series: string | null;
  doorProfile: string;
  category: string;
  parts: { id: string }[];
};

type Part = {
  id: string;
  partName: string;
  declaredHead: string;
  bomMaster?: { modelName: string; version: string } | null;
};

export default function FullBuilder() {
  const router = useRouter();
  const [modelName, setModelName] = useState("");
  const [version, setVersion] = useState("");
  const [seriesOptions, setSeriesOptions] = useState<string[]>([]);
  const [series, setSeries] = useState("");
  const [topPanel, setTopPanel] = useState("");
  const [doorProfile, setDoorProfile] = useState("");

  useEffect(() => {
    fetch("/api/series")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const names = data.map((s: any) => s.name);
          setSeriesOptions(names);
        }
      });
  }, []);

  const [allBoms, setAllBoms] = useState<BomMaster[]>([]);
  const [loadingBoms, setLoadingBoms] = useState(true);

  const [selectedCoolingIds, setSelectedCoolingIds] = useState<string[]>([]);
  const [selectedElectricalIds, setSelectedElectricalIds] = useState<string[]>([]);
  const [selectedStructuralIds, setSelectedStructuralIds] = useState<string[]>([]);
  const [selectedDoorProfileIds, setSelectedDoorProfileIds] = useState<string[]>([]);
  const [selectedTopPanelIds, setSelectedTopPanelIds] = useState<string[]>([]);
  const [selectedOthersIds, setSelectedOthersIds] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Part[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedParts, setSelectedParts] = useState<Part[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (searchQuery.length < 2) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/parts/search?q=${encodeURIComponent(searchQuery)}&series=${series}`);
        const data = await res.json();
        setSearchResults(data);
      } catch (e) { console.error(e); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, series]);

  const addPart = (part: Part) => {
    if (selectedParts.find(p => p.id === part.id)) return;
    setSelectedParts([...selectedParts, part]);
  };

  const removePart = (id: string) => {
    setSelectedParts(selectedParts.filter(p => p.id !== id));
  };

  useEffect(() => {
    fetch("/api/boms")
      .then(r => r.json())
      .then(data => {
        setAllBoms(data);
        setLoadingBoms(false);
      })
      .catch(e => {
        console.error(e);
        setLoadingBoms(false);
      });
  }, []);

  const coolingBoms = allBoms.filter(b => b.category === "COOLING" && b.series === series);
  const electricalBoms = allBoms.filter(b => b.category === "ELECTRICAL" && b.series === series);
  const structuralBoms = allBoms.filter(b => b.category === "STRUCTURAL" && b.series === series);
  const doorProfileBoms = allBoms.filter(b => b.category === "DOOR_PROFILE" && b.series === series);
  const topPanelBoms = allBoms.filter(b => b.category === "TOP_PANEL" && b.series === series);
  const othersBoms = allBoms.filter(b => b.category === "OTHERS" && b.series === series);

  const handleSave = async () => {
    if (!modelName || !version || !doorProfile || !series) {
      setError("Please fill in target identity details.");
      return;
    }
    if (selectedCoolingIds.length === 0 && selectedElectricalIds.length === 0 && selectedStructuralIds.length === 0) {
      setError("Please select at least one category BOM.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      // Gather all part IDs from selected BOMs
      const childBomIds = [
        ...selectedCoolingIds,
        ...selectedElectricalIds,
        ...selectedStructuralIds,
        ...selectedDoorProfileIds,
        ...selectedTopPanelIds,
        ...selectedOthersIds
      ];

      const partIds: string[] = [];
      childBomIds.forEach(id => {
        const bom = allBoms.find(b => b.id === id);
        if (bom) partIds.push(...bom.parts.map(p => p.id));
      });

      const res = await fetch("/api/boms/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelName,
          version,
          doorProfile,
          series,
          topPanel,
          category: "FULL",
          childBomIds,
          partIds: [...partIds, ...selectedParts.map(p => p.id)],
        }),
      });
      if (!res.ok) throw new Error("Failed to save Full BOM");
      setSuccess(true);
      setTimeout(() => router.push("/builder"), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => router.push("/builder")} className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Assemble Full BOM</h1>
          <p className="text-gray-400">Combine sub-assembly reports into a final Master BOM</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Target Identity */}
        <div className="space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-8">
            <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-8">Master BOM Identity</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase font-bold tracking-tight">Series</label>
                <select
                  className="input-base w-full h-11 text-sm"
                  value={series}
                  onChange={e => setSeries(e.target.value)}
                >
                  <option value="">None (Unassigned)</option>
                  {seriesOptions.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase font-bold tracking-tight">Model Name</label>
                <input className="input-base w-full h-11 text-sm" placeholder="e.g. 150L" value={modelName} onChange={e => setModelName(e.target.value)} />
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase font-bold tracking-tight">Top Panel</label>
                <input className="input-base w-full h-11 text-sm" placeholder="e.g. T-150" value={topPanel} onChange={e => setTopPanel(e.target.value)} />
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase font-bold tracking-tight">Door Profile</label>
                <input className="input-base w-full h-11 text-sm" placeholder="e.g. GDEL" value={doorProfile} onChange={e => setDoorProfile(e.target.value)} />
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase font-bold tracking-tight">Version</label>
                <input className="input-base w-full h-11 text-sm" placeholder="e.g. 0101" value={version} onChange={e => setVersion(e.target.value)} />
              </div>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving || success || loadingBoms}
            className={`w-full py-5 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all text-lg ${success
              ? "bg-emerald-600 text-white"
              : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20"
              }`}
          >
            {saving ? <Loader2 className="w-6 h-6 animate-spin" /> : success ? <Check className="w-6 h-6" /> : <Save className="w-6 h-6" />}
            {saving ? "Assembling..." : success ? "Assembled Successfully!" : "Assemble Final BOM"}
          </button>
          {error && <p className="text-red-400 text-sm text-center font-medium bg-red-900/20 py-3 rounded-xl border border-red-500/20">{error}</p>}
        </div>

        {/* Component Selection */}
        <div className="space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-8">
            <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-8">Select Components</h2>

            <div className="grid grid-cols-2 gap-x-6 gap-y-8">
              {/* Structural */}
              <CategorySelector
                label="Structural BOM"
                icon={<Box className="w-4 h-4 text-emerald-500" />}
                bgColor="bg-emerald-600/10"
                options={structuralBoms}
                selectedIds={selectedStructuralIds}
                onChange={setSelectedStructuralIds}
              />

              {/* Door Profile */}
              <CategorySelector
                label="Door Profile BOM"
                icon={<DoorOpen className="w-4 h-4 text-teal-500" />}
                bgColor="bg-teal-600/10"
                options={doorProfileBoms}
                selectedIds={selectedDoorProfileIds}
                onChange={setSelectedDoorProfileIds}
              />

              {/* Top Panel */}
              <CategorySelector
                label="Top Panel BOM"
                icon={<Layout className="w-4 h-4 text-emerald-500" />}
                bgColor="bg-emerald-600/10"
                options={topPanelBoms}
                selectedIds={selectedTopPanelIds}
                onChange={setSelectedTopPanelIds}
              />

              {/* Cooling */}
              <CategorySelector
                label="Cooling BOM"
                icon={<Thermometer className="w-4 h-4 text-blue-500" />}
                bgColor="bg-blue-600/10"
                options={coolingBoms}
                selectedIds={selectedCoolingIds}
                onChange={setSelectedCoolingIds}
              />

              {/* Electrical */}
              <CategorySelector
                label="Electrical BOM"
                icon={<Zap className="w-4 h-4 text-yellow-500" />}
                bgColor="bg-yellow-600/10"
                options={electricalBoms}
                selectedIds={selectedElectricalIds}
                onChange={setSelectedElectricalIds}
              />

              {/* Others */}
              <CategorySelector
                label="Others BOM"
                icon={<MoreHorizontal className="w-4 h-4 text-gray-400" />}
                bgColor="bg-gray-600/20"
                options={othersBoms}
                selectedIds={selectedOthersIds}
                onChange={setSelectedOthersIds}
              />
            </div>

            {loadingBoms && (
              <div className="mt-8 flex items-center justify-center gap-3 text-gray-500 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading existing BOMs...
              </div>
            )}
          </div>

          {/* Parts Library Selection */}
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-8">
            <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-6 flex items-center justify-between">
              Add Individual Parts
              <span className="bg-blue-600/20 text-blue-400 px-2 rounded-full normal-case">{selectedParts.length} selected</span>
            </h2>

            <div className="relative mb-6">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                className="input-base w-full !pl-10 h-12"
                placeholder="Search library for extra parts..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              {searching && <Loader2 className="w-4 h-4 text-blue-500 animate-spin absolute right-4 top-1/2 -translate-y-1/2" />}
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="mb-6 max-h-40 overflow-y-auto space-y-2 pr-2 scrollbar-thin">
                {searchResults.map(part => {
                  const isSelected = selectedParts.some(p => p.id === part.id);
                  return (
                    <button
                      key={part.id}
                      onClick={() => addPart(part)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between group ${
                        isSelected 
                          ? "bg-blue-600/10 border-blue-500/50 ring-1 ring-blue-500/20" 
                          : "bg-gray-800/50 border-gray-700 hover:border-blue-500/50"
                      }`}
                    >
                      <div>
                        <p className={`text-sm font-bold transition-colors ${isSelected ? "text-blue-400" : "text-white group-hover:text-blue-400"}`}>
                          {part.partName}
                        </p>
                        <p className="text-[10px] text-gray-500">{part.declaredHead}</p>
                      </div>
                      {isSelected ? (
                        <Check className="w-4 h-4 text-blue-500" />
                      ) : (
                        <Plus className="w-4 h-4 text-gray-600 group-hover:text-blue-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Manual Parts */}
            <div className="flex flex-wrap gap-2">
              {selectedParts.map(part => (
                <div key={part.id} className="flex items-center gap-2 bg-blue-600/10 border border-blue-500/20 rounded-lg pl-3 pr-2 py-1.5">
                  <span className="text-xs text-blue-300 font-medium">{part.partName}</span>
                  <button onClick={() => removePart(part.id)} className="text-blue-500 hover:text-red-400 transition-colors">
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Internal Helper Component for Category Selection
function CategorySelector({ label, icon, bgColor, options, selectedIds, onChange }: any) {
  const handleToggle = (id: string) => {
    if (!id) return;
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x: string) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="bg-gray-800/20 border border-gray-800/50 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg ${bgColor} flex items-center justify-center`}>
            {icon}
          </div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-tight">{label}</label>
        </div>
        <span className="text-[10px] bg-gray-800 text-gray-500 px-2 py-0.5 rounded-full font-bold">
          {selectedIds.length} Selected
        </span>
      </div>

      <div className="space-y-3">
        <select
          className="input-base w-full h-10 text-xs"
          value=""
          onChange={e => handleToggle(e.target.value)}
        >
          <option value="">+ Add {label}...</option>
          {options.map((b: any) => (
            <option key={b.id} value={b.id} disabled={selectedIds.includes(b.id)}>
              {b.modelName} | {b.version} {selectedIds.includes(b.id) ? "✓" : ""}
            </option>
          ))}
        </select>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {selectedIds.map((id: string) => {
              const bom = options.find((o: any) => o.id === id);
              if (!bom) return null;
              return (
                <div key={id} className="flex items-center gap-2 bg-gray-800 border border-gray-700 pl-3 pr-1 py-1 rounded-lg">
                  <span className="text-[10px] text-gray-300 font-medium">{bom.modelName} v{bom.version}</span>
                  <button 
                    onClick={() => handleToggle(id)}
                    className="p-1 hover:bg-gray-700 rounded-md transition-colors"
                  >
                    <X className="w-3 h-3 text-gray-500" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
