"use client";

import { useState, useEffect } from "react";
import { Save, ArrowLeft, Loader2, Check, Vault } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import BomVaultGrid, { VaultRow } from "@/components/BomVaultGrid";

const CATEGORIES = ["STRUCTURAL", "DOOR_PROFILE", "TOP_PANEL", "COOLING", "ELECTRICAL", "OTHERS"];

export default function BomVaultNewClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [seriesOptions, setSeriesOptions] = useState<string[]>([]);
  const [series, setSeries] = useState("");
  const [modelName, setModelName] = useState("");
  const [version, setVersion] = useState("");
  const [doorProfile, setDoorProfile] = useState("");
  const [topPanel, setTopPanel] = useState("");
  const [category, setCategory] = useState(searchParams.get("category") || CATEGORIES[0]);

  const [rows, setRows] = useState<VaultRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/series")
      .then((r) => r.json())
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
          // De-duplicate by partId (one part may expand to multiple RM rows)
          parts: rows.reduce((acc: any[], r) => {
            if (!acc.find((x) => x.id === r.partId)) {
              acc.push({ id: r.partId, segmentName: r.segmentName, lineSequence: (acc.length + 1) * 10 });
            }
            return acc;
          }, []),
        }),
      });
      if (!res.ok) throw new Error("Failed to save BOM");
      setSuccess(true);
      setTimeout(() => router.push("/bom-vault"), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const displayModel = (() => {
    if (category === "DOOR_PROFILE") return doorProfile || "…";
    if (category === "TOP_PANEL") return topPanel || "…";
    return modelName || "…";
  })();

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Top Bar */}
      <div className="shrink-0 bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center gap-4">
        <button onClick={() => router.push("/bom-vault")} className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
            <Vault className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">New BOM Vault Entry</h1>
            <p className="text-gray-500 text-xs">Drag parts from the panel · drag rows to reorder</p>
          </div>
        </div>

        {/* Identity inputs inline */}
        <div className="flex items-center gap-3 ml-6">
          {/* Category pills */}
          <div className="flex gap-1.5">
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

          <div className="w-px h-5 bg-gray-700" />

          {/* Series */}
          <select
            className="input-base h-9 text-xs w-28"
            value={series}
            onChange={(e) => setSeries(e.target.value)}
          >
            <option value="">Series</option>
            {seriesOptions.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>

          {/* Model / Door / Top */}
          {category !== "DOOR_PROFILE" && category !== "TOP_PANEL" && (
            <input
              className="input-base h-9 text-xs w-28"
              placeholder="Model (e.g. 126L)"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
            />
          )}
          {category === "DOOR_PROFILE" && (
            <input
              className="input-base h-9 text-xs w-28"
              placeholder="Door Profile"
              value={doorProfile}
              onChange={(e) => setDoorProfile(e.target.value)}
            />
          )}
          {category === "TOP_PANEL" && (
            <input
              className="input-base h-9 text-xs w-28"
              placeholder="Top Panel"
              value={topPanel}
              onChange={(e) => setTopPanel(e.target.value)}
            />
          )}

          {/* Version */}
          <input
            className="input-base h-9 text-xs w-24"
            placeholder="Version"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
          />
        </div>

        <div className="ml-auto flex items-center gap-3">
          <span className="text-gray-500 text-sm">{rows.length} parts</span>
          <button
            onClick={handleSave}
            disabled={saving || success}
            className={`px-5 py-2 rounded-xl font-bold flex items-center gap-2 transition-all text-sm ${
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
            {saving ? "Saving..." : success ? "Saved!" : "Save to Vault"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="shrink-0 mx-6 mt-3 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Grid — fills remaining height */}
      <div className="flex-1 overflow-hidden p-4">
        <BomVaultGrid
          rows={rows}
          onChange={setRows}
          model={displayModel}
          doorProfile={doorProfile}
          version={version}
          topPanel={topPanel}
        />
      </div>
    </div>
  );
}
