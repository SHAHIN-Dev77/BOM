"use client";

import { useState, useEffect } from "react";
import { FileSpreadsheet, Download, Loader2, Thermometer, Zap, Box, ArrowLeft, Layout, DoorOpen, MoreHorizontal } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";

type BomMaster = {
  id: string;
  modelName: string;
  version: string;
  doorProfile: string | null;
  series: string | null;
  category: string;
  parts: { id: string; declaredHead: string; rawMaterials: unknown[] }[];
};

export default function GeneratePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [boms, setBoms] = useState<BomMaster[]>([]);
  const [modelName, setModelName] = useState(searchParams.get("model") || "");
  const [version, setVersion] = useState(searchParams.get("version") || "");
  const [doorProfile, setDoorProfile] = useState(searchParams.get("door") || "");
  const [series, setSeries] = useState(searchParams.get("series") || "");
  const [topPanel, setTopPanel] = useState(searchParams.get("topPanel") || "");
  const [loadingType, setLoadingType] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<BomMaster | null>(null);

  useEffect(() => {
    fetch("/api/boms")
      .then((r) => r.json())
      .then(setBoms)
      .catch(console.error);
  }, []);

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const bom = boms.find((b) => b.id === e.target.value);
    if (bom) {
      setModelName(bom.modelName);
      setVersion(bom.version);
      setDoorProfile(bom.doorProfile || "");
      setSeries(bom.series || "");
      setTopPanel((bom as any).topPanel || "");
      setPreview(bom);
    }
  };

  const handleGenerate = async (type: "Full" | "Cooling" | "Electrical" | "Structural" | "Door Profile" | "Top Panel" | "Others") => {
    if (!modelName || !version || !doorProfile) {
      setError("Please fill all fields or select a BOM.");
      return;
    }
    setError("");
    setLoadingType(type);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelName, version, doorProfile, series, topPanel, category: type }),
      });
      if (!res.ok) {
        const e = await res.json();
        throw new Error(e.error || "Generation failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}_BOM_${modelName}_${version}.xlsx`.replace(/\s+/g, "_");
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoadingType(null);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => router.push("/")} className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Generate BOM Excel</h1>
          <p className="text-gray-400 text-sm">Download full or sub-assembly version-wise BOM reports</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Selection */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-6 flex items-center gap-2">
              <Box className="w-4 h-4" /> BOM Selection
            </h2>
            
            <div className="space-y-5">
              <div>
                <label className="block text-xs text-gray-500 mb-2 font-medium">Select Existing Model/Version</label>
                <select className="input-base w-full h-12" onChange={handleSelect} defaultValue="">
                  <option value="" disabled>— Choose a recorded BOM —</option>
                  {boms.map((b) => (
                    <option key={b.id} value={b.id}>
                      [{b.category}] {(() => {
                        const series = b.series || "500";
                        const version = b.version || "0101";
                        let coreModel = b.modelName;

                        if (coreModel.includes(" • ") || coreModel.includes(" | ")) {
                          const parts = coreModel.split(/[|•]/).map(p => p.trim());
                          if (parts.length >= 3) coreModel = parts[1];
                          else if (parts.length === 2) coreModel = parts[1];
                        }
                        
                        coreModel = coreModel.replace(/[\s•|]+v?\d+.*$/i, "").replace(/^v\d+/i, "").trim();

                        return `${series} • ${coreModel} • v${version}`;
                      })()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 border-t border-gray-800">
                <p className="text-[10px] text-gray-600 uppercase font-bold mb-3 tracking-tighter">Manual Entry</p>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Model</label>
                    <input className="input-base w-full text-xs" placeholder="RF-100" value={modelName} onChange={(e) => setModelName(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Version</label>
                    <input className="input-base w-full text-xs" placeholder="V1" value={version} onChange={(e) => setVersion(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Series</label>
                    <input className="input-base w-full text-xs" placeholder="500" value={series} onChange={(e) => setSeries(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Top Panel</label>
                    <input className="input-base w-full text-xs" placeholder="T-150" value={topPanel} onChange={(e) => setTopPanel(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 mb-1">Door Profile</label>
                    <input className="input-base w-full text-xs" placeholder="GDEL" value={doorProfile} onChange={(e) => setDoorProfile(e.target.value)} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {preview && (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-4">Content Summary</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-gray-800/50 rounded-xl border border-gray-700">
                  <p className="text-gray-500 text-xs mb-1">Total Parts</p>
                  <p className="text-2xl font-bold text-white">{preview.parts.length}</p>
                </div>
                <div className="p-4 bg-gray-800/50 rounded-xl border border-gray-700">
                  <p className="text-gray-500 text-xs mb-1">Total Raw Materials</p>
                  <p className="text-2xl font-bold text-white">
                    {preview.parts.reduce((a, p) => a + (p.rawMaterials?.length ?? 0), 0)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Download Actions */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 sticky top-8">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-6">Available Reports</h2>
            
            <div className="flex flex-col gap-3">
              <button
                onClick={() => handleGenerate("Full")}
                disabled={!!loadingType || !modelName}
                className="btn-success flex items-center justify-between px-5 py-4 text-sm font-bold group h-14"
              >
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-5 h-5" />
                  <span>Master BOM</span>
                </div>
                {loadingType === "Full" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />}
              </button>

              <div className="h-px bg-gray-800 my-2"></div>
              <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest px-2">Sub-Assembly BOMs</p>

              <button
                onClick={() => handleGenerate("Structural")}
                disabled={!!loadingType || !modelName}
                className="bg-emerald-900/20 hover:bg-emerald-800/40 border border-emerald-500/30 text-emerald-300 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <Box className="w-5 h-5" />
                  <span>Structural BOM</span>
                </div>
                {loadingType === "Structural" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>

              <button
                onClick={() => handleGenerate("Door Profile")}
                disabled={!!loadingType || !modelName}
                className="bg-teal-900/20 hover:bg-teal-800/40 border border-teal-500/30 text-teal-300 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <DoorOpen className="w-5 h-5" />
                  <span>Door Profile BOM</span>
                </div>
                {loadingType === "Door Profile" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>

              <button
                onClick={() => handleGenerate("Top Panel")}
                disabled={!!loadingType || !modelName}
                className="bg-emerald-900/20 hover:bg-emerald-800/40 border border-emerald-500/30 text-emerald-300 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <Layout className="w-5 h-5" />
                  <span>Top Panel BOM</span>
                </div>
                {loadingType === "Top Panel" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>

              <button
                onClick={() => handleGenerate("Cooling")}
                disabled={!!loadingType || !modelName}
                className="bg-blue-900/20 hover:bg-blue-800/40 border border-blue-500/30 text-blue-300 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <Thermometer className="w-5 h-5" />
                  <span>Cooling BOM</span>
                </div>
                {loadingType === "Cooling" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>

              <button
                onClick={() => handleGenerate("Electrical")}
                disabled={!!loadingType || !modelName}
                className="bg-yellow-900/20 hover:bg-yellow-800/40 border border-yellow-500/30 text-yellow-300 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <Zap className="w-5 h-5" />
                  <span>Electrical BOM</span>
                </div>
                {loadingType === "Electrical" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>

              <button
                onClick={() => handleGenerate("Others")}
                disabled={!!loadingType || !modelName}
                className="bg-gray-800/40 hover:bg-gray-700/60 border border-gray-600/30 text-gray-400 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <MoreHorizontal className="w-5 h-5" />
                  <span>Others BOM</span>
                </div>
                {loadingType === "Others" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>

              <button
                onClick={() => handleGenerate("Top Panel")}
                disabled={!!loadingType || !modelName}
                className="bg-teal-900/20 hover:bg-teal-800/40 border border-teal-500/30 text-teal-300 flex items-center justify-between px-5 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 h-14"
              >
                <div className="flex items-center gap-3">
                  <Layout className="w-5 h-5" />
                  <span>Top Panel BOM</span>
                </div>
                {loadingType === "Top Panel" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 opacity-50" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
