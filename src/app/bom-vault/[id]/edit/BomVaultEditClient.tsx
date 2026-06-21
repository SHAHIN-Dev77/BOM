"use client";

import { useState, useMemo } from "react";
import { RefreshCw, ArrowLeft, Loader2, Check, Vault } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BomVaultGrid, { VaultRow } from "@/components/BomVaultGrid";

type Part = {
  id: string;
  partName: string;
  partCode?: string | null;
  declaredHead: string;
  segmentName?: string | null;
  sfgCode?: string | null;
  sfgName?: string | null;
  rawMaterials?: any[];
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

function expandPartsToVaultRows(parts: Part[]): VaultRow[] {
  return parts.flatMap((p) => {
    const base = {
      partId: p.id,
      partName: p.partName,
      partCode: p.partCode,
      segmentName: p.segmentName,
      declaredHead: p.declaredHead,
      sfgCode: p.sfgCode,
      sfgName: p.sfgName,
    };

    if (!p.rawMaterials || p.rawMaterials.length === 0) {
      return [{ id: p.id, ...base }];
    }

    return p.rawMaterials.map((rm, i) => ({
      id: `${p.id}::${i}`,
      ...base,
      itemCode: rm.itemCode,
      rmName: rm.rawMaterialName,
      materialRecipe: rm.recipe != null ? String(rm.recipe) : null,
      qty: rm.qty,
      consumption: rm.consumption,
      allowancePct: rm.allowancePercent,
      uom: rm.uom,
    }));
  });
}

export default function BomVaultEditClient({ bom }: { bom: BomData }) {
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

  const [rows, setRows] = useState<VaultRow[]>(() => expandPartsToVaultRows(bom.parts));
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const originalIds = useMemo(() => new Set(bom.parts.map((p) => p.id)), [bom.parts]);

  // Use partId for de-dup since one part can produce multiple RM rows
  const addedCount = [...new Set(rows.filter((r) => !originalIds.has(r.partId)).map((r) => r.partId))].length;
  const removedCount = bom.parts.filter((p) => !rows.find((r) => r.partId === p.id)).length;
  const hasChanges = addedCount > 0 || removedCount > 0;

  const handleUpdate = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/boms/${bom.id}/update-diff`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // De-duplicate by partId (multi-RM rows share same partId)
          newPartIds: [...new Set(rows.map((r) => r.partId))],
          partSegments: rows.reduce((acc: any[], r, i) => {
            if (!acc.find((x) => x.id === r.partId)) {
              acc.push({ id: r.partId, segmentName: r.segmentName, lineSequence: (acc.length + 1) * 10 });
            }
            return acc;
          }, []),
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
      a.download = `Changes_${bom.modelName}_${bom.version}_${bom.category}.xlsx`.replace(/\s+/g, "_");
      a.click();
      URL.revokeObjectURL(url);

      setSuccess(true);
      setTimeout(() => router.push("/bom-vault"), 2000);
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

  const displayModel = (() => {
    if (bom.category === "DOOR_PROFILE") return doorProfile || "…";
    if (bom.category === "TOP_PANEL") return topPanel || "…";
    return modelName || "…";
  })();

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Top Bar */}
      <div className="shrink-0 bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center gap-4">
        <Link href="/bom-vault" className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
            <Vault className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white leading-tight">{displayTitle}</h1>
            <p className="text-gray-500 text-xs">
              BOM Vault · Edit ·{" "}
              <span className="text-blue-400 uppercase font-bold">{bom.category}</span>
            </p>
          </div>
        </div>

        {/* Identity edits */}
        <div className="flex items-center gap-3 ml-6">
          <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase">
            {bom.category}
          </span>

          <div className="w-px h-5 bg-gray-700" />

          {/* Series */}
          <div className="flex flex-col">
            <label className="text-[9px] text-gray-600 uppercase font-bold mb-0.5">Series</label>
            <input
              className="input-base h-8 text-xs w-24"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
            />
          </div>

          {bom.category !== "DOOR_PROFILE" && bom.category !== "TOP_PANEL" && (
            <div className="flex flex-col">
              <label className="text-[9px] text-gray-600 uppercase font-bold mb-0.5">Model</label>
              <input
                className="input-base h-8 text-xs w-24"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
              />
            </div>
          )}
          {bom.category === "DOOR_PROFILE" && (
            <div className="flex flex-col">
              <label className="text-[9px] text-gray-600 uppercase font-bold mb-0.5">Door Profile</label>
              <input
                className="input-base h-8 text-xs w-28"
                value={doorProfile}
                onChange={(e) => setDoorProfile(e.target.value)}
              />
            </div>
          )}
          {bom.category === "TOP_PANEL" && (
            <div className="flex flex-col">
              <label className="text-[9px] text-gray-600 uppercase font-bold mb-0.5">Top Panel</label>
              <input
                className="input-base h-8 text-xs w-28"
                value={topPanel}
                onChange={(e) => setTopPanel(e.target.value)}
              />
            </div>
          )}

          <div className="flex flex-col">
            <label className="text-[9px] text-gray-600 uppercase font-bold mb-0.5">Version</label>
            <input
              className="input-base h-8 text-xs w-20"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </div>
        </div>

        <div className="ml-auto flex items-center gap-3">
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
            className={`px-5 py-2 rounded-xl font-bold flex items-center gap-2 transition-all text-sm ${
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
            {saving ? "Updating..." : success ? "Updated!" : "Update & Propagate"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="shrink-0 mx-6 mt-3 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Grid */}
      <div className="flex-1 overflow-hidden p-4">
        <BomVaultGrid
          rows={rows}
          onChange={setRows}
          originalIds={originalIds}
          model={displayModel}
          doorProfile={doorProfile}
          version={version}
          topPanel={topPanel}
        />
      </div>

      <p className="shrink-0 text-gray-700 text-xs text-center py-2">
        Saving will auto-update all linked Master BOMs and download an Excel change report.
      </p>
    </div>
  );
}
