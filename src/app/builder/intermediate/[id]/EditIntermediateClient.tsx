"use client";

import { useState, useMemo } from "react";
import { RefreshCw, ArrowLeft, Loader2, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ExcelBomGrid, { BomRow } from "@/components/ExcelBomGrid";

type Part = {
  id: string;
  partName: string;
  partCode?: string | null;
  declaredHead: string;
  segmentName?: string | null;
  sfgCode?: string | null;
  bomMaster?: { modelName: string; version: string } | null;
};

type BomData = {
  id: string;
  modelName: string;
  version: string;
  doorProfile: string | null;
  topPanel: string | null;
  series: string | null;
  category: string;
  parts: Part[];
};

function partToBomRow(p: Part): BomRow {
  return {
    id: p.id,
    partName: p.partName,
    partCode: p.partCode,
    segmentName: p.segmentName,
    declaredHead: p.declaredHead,
    sfgCode: p.sfgCode,
  };
}

export default function EditIntermediateClient({ bom }: { bom: BomData }) {
  const router = useRouter();

  const [modelName, setModelName] = useState(() => {
    if (bom.modelName.includes(" • ") || bom.modelName.includes(" | ")) {
      const parts = bom.modelName.split(/[|•]/).map((p) => p.trim());
      return parts[1] || bom.modelName;
    }
    return bom.modelName;
  });
  const [version, setVersion] = useState(bom.version);
  const [series, setSeries] = useState(bom.series || "500");
  const [doorProfile, setDoorProfile] = useState(bom.doorProfile || "");
  const [topPanel, setTopPanel] = useState(bom.topPanel || "");

  const [rows, setRows] = useState<BomRow[]>(bom.parts.map(partToBomRow));
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const originalIds = useMemo(() => new Set(bom.parts.map((p) => p.id)), [bom.parts]);

  const addedCount = rows.filter((r) => !originalIds.has(r.id)).length;
  const removedCount = bom.parts.filter((p) => !rows.find((r) => r.id === p.id)).length;
  const hasChanges = addedCount > 0 || removedCount > 0;

  const handleUpdate = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/boms/${bom.id}/update-diff`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPartIds: rows.map((r) => r.id),
          // send segment overrides per row
          partSegments: rows.map((r, i) => ({
            id: r.id,
            segmentName: r.segmentName,
            lineSequence: (i + 1) * 10,
          })),
          modelName,
          version,
          series,
          doorProfile,
          topPanel,
        }),
      });

      if (!res.ok) {
        const e = await res.json();
        throw new Error(e.error || "Update failed");
      }

      // Download Excel diff report
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Changes_${bom.modelName}_${bom.version}_${bom.category}.xlsx`.replace(
        /\s+/g,
        "_"
      );
      a.click();
      URL.revokeObjectURL(url);

      setSuccess(true);
      setTimeout(() => router.push("/boms/intermediate"), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  // Format display title
  const displayTitle = (() => {
    const s = bom.series || "500";
    const v = bom.version || "0101";
    let core = bom.modelName;
    if (core.includes(" • ") || core.includes(" | ")) {
      const parts = core.split(/[|•]/).map((p) => p.trim());
      core = parts.length >= 3 ? parts[1] : parts[1] || core;
    }
    core = core.replace(/[\s•|]+v?\d+.*$/i, "").replace(/^v\d+/i, "").trim();
    return `${s} • ${core} • v${v}`;
  })();

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link href="/boms/intermediate" className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">{displayTitle}</h1>
          <p className="text-gray-400 text-sm">
            Edit sub-assembly BOM —{" "}
            <span className="text-blue-400 font-bold uppercase">{bom.category}</span>
            <span className="ml-3 text-gray-600">·</span>
            <span className="ml-3 text-gray-500 text-xs">
              Drag rows to reorder · type in the last row to search &amp; add parts
            </span>
          </p>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {/* Change badges */}
          {addedCount > 0 && (
            <span className="bg-emerald-600/10 border border-emerald-500/20 rounded-lg px-3 py-1.5 text-emerald-400 text-xs font-bold">
              +{addedCount} added
            </span>
          )}
          {removedCount > 0 && (
            <span className="bg-red-600/10 border border-red-500/20 rounded-lg px-3 py-1.5 text-red-400 text-xs font-bold">
              −{removedCount} removed
            </span>
          )}

          <button
            onClick={handleUpdate}
            disabled={saving || success || !hasChanges}
            className={`px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all text-sm ${
              success
                ? "bg-emerald-600 text-white"
                : !hasChanges
                ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20"
            }`}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : success ? (
              <Check className="w-4 h-4" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {saving
              ? "Updating..."
              : success
              ? "Updated! Downloading..."
              : "Update & Propagate Changes"}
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
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 items-end">
          <div>
            <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
              Category
            </label>
            <span className="inline-flex items-center px-3 py-2 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase">
              {bom.category}
            </span>
          </div>
          <div>
            <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
              Series
            </label>
            <input
              className="input-base w-full h-10 text-sm"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
            />
          </div>
          {bom.category !== "DOOR_PROFILE" && bom.category !== "TOP_PANEL" && (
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
          {bom.category === "DOOR_PROFILE" && (
            <div>
              <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
                Door Profile
              </label>
              <input
                className="input-base w-full h-10 text-sm"
                value={doorProfile}
                onChange={(e) => setDoorProfile(e.target.value)}
              />
            </div>
          )}
          {bom.category === "TOP_PANEL" && (
            <div>
              <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
                Top Panel
              </label>
              <input
                className="input-base w-full h-10 text-sm"
                value={topPanel}
                onChange={(e) => setTopPanel(e.target.value)}
              />
            </div>
          )}
          <div>
            <label className="block text-[10px] text-gray-500 mb-1.5 uppercase font-bold tracking-wider">
              Version
            </label>
            <input
              className="input-base w-full h-10 text-sm"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Excel Grid */}
      <ExcelBomGrid rows={rows} onChange={setRows} originalIds={originalIds} />

      <p className="text-gray-700 text-xs text-center mt-4">
        Saving will auto-update all linked Master BOMs and download an Excel change report.
      </p>
    </div>
  );
}
