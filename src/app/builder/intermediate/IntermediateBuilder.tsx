"use client";

import { useState, useEffect } from "react";
import { Save, ArrowLeft, Loader2, Check } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import ExcelBomGrid, { BomRow } from "@/components/ExcelBomGrid";

const CATEGORIES = ["STRUCTURAL", "DOOR_PROFILE", "TOP_PANEL", "COOLING", "ELECTRICAL", "OTHERS"];

export default function IntermediateBuilder() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [seriesOptions, setSeriesOptions] = useState<string[]>([]);
  const [series, setSeries] = useState("");
  const [modelName, setModelName] = useState("");
  const [version, setVersion] = useState("");
  const [doorProfile, setDoorProfile] = useState("");
  const [topPanel, setTopPanel] = useState("");
  const [category, setCategory] = useState(searchParams.get("category") || CATEGORIES[0]);

  const [rows, setRows] = useState<BomRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/series")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setSeriesOptions(data.map((s: any) => s.name));
      });
  }, []);

  const handleSave = async () => {
    const isDoor = category === "DOOR_PROFILE";
    const isTop = category === "TOP_PANEL";

    if (isDoor && (!doorProfile || !series || rows.length === 0)) {
      setError("Please fill in Door Profile, Series and add at least one part.");
      return;
    }
    if (isTop && (!topPanel || !series || rows.length === 0)) {
      setError("Please fill in Top Panel, Series and add at least one part.");
      return;
    }
    if (!isDoor && !isTop && (!modelName || !version || !series || rows.length === 0)) {
      setError("Please fill in Model Name, Version, Series and add at least one part.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      let finalModelName = modelName;
      if (isDoor) finalModelName = `${series} • ${doorProfile} • v${version}`;
      else if (isTop) finalModelName = `${series} • ${topPanel} • v${version}`;
      else finalModelName = `${series} • ${modelName} • v${version}`;

      const res = await fetch("/api/boms/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelName: finalModelName,
          version,
          series,
          doorProfile: doorProfile || "",
          topPanel: topPanel || "",
          category,
          // Send parts in the exact order of the grid rows, with their segment names
          parts: rows.map((r, i) => ({
            id: r.id,
            segmentName: r.segmentName,
            lineSequence: (i + 1) * 10,
          })),
        }),
      });
      if (!res.ok) throw new Error("Failed to save BOM");
      setSuccess(true);
      setTimeout(() => router.push("/builder"), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => router.push("/builder")} className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Build Sub-Assembly BOM</h1>
          <p className="text-gray-400 text-sm">
            Add parts below — drag rows to reorder, or type in the last row to search
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-gray-500 text-sm">{rows.length} parts</span>
          <button
            onClick={handleSave}
            disabled={saving || success}
            className={`px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all text-sm ${
              success
                ? "bg-emerald-600 text-white"
                : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20"
            }`}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : success ? (
              <Check className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? "Saving..." : success ? "Saved!" : "Save Sub-Assembly BOM"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Identity bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Category */}
          <div className="lg:col-span-2">
            <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
              Category
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all border ${
                    category === cat
                      ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Series */}
          <div>
            <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
              Series
            </label>
            <select
              className="input-base w-full h-10 text-sm"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
            >
              <option value="">All Series</option>
              {seriesOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* Model Name */}
          {category !== "DOOR_PROFILE" && category !== "TOP_PANEL" && (
            <div>
              <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
                Model Name
              </label>
              <input
                className="input-base w-full h-10 text-sm"
                placeholder="e.g. 126L"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
              />
            </div>
          )}

          {/* Door Profile */}
          {category === "DOOR_PROFILE" && (
            <div>
              <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
                Door Profile
              </label>
              <input
                className="input-base w-full h-10 text-sm"
                placeholder="e.g. GDEL"
                value={doorProfile}
                onChange={(e) => setDoorProfile(e.target.value)}
              />
            </div>
          )}

          {/* Top Panel */}
          {category === "TOP_PANEL" && (
            <div>
              <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
                Top Panel
              </label>
              <input
                className="input-base w-full h-10 text-sm"
                placeholder="e.g. T-150"
                value={topPanel}
                onChange={(e) => setTopPanel(e.target.value)}
              />
            </div>
          )}

          {/* Version */}
          <div>
            <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
              Version
            </label>
            <input
              className="input-base w-full h-10 text-sm"
              placeholder="e.g. 0101"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Excel Grid */}
      <ExcelBomGrid rows={rows} onChange={setRows} />
    </div>
  );
}
