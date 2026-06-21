import { ArrowLeft, Box, Package, Layers, DollarSign, ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBomWithResolvedParts, calcPartPrice } from "@/lib/bom-utils";

export const dynamic = "force-dynamic";

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  STRUCTURAL:   { bg: "bg-purple-600/20",  text: "text-purple-400",  border: "border-purple-500/20" },
  COOLING:      { bg: "bg-blue-600/20",    text: "text-blue-400",    border: "border-blue-500/20"   },
  ELECTRICAL:   { bg: "bg-yellow-600/20",  text: "text-yellow-400",  border: "border-yellow-500/20" },
  DOOR_PROFILE: { bg: "bg-teal-600/20",    text: "text-teal-400",    border: "border-teal-500/20"   },
  TOP_PANEL:    { bg: "bg-emerald-600/20", text: "text-emerald-400", border: "border-emerald-500/20"},
  OTHERS:       { bg: "bg-gray-700/40",    text: "text-gray-400",    border: "border-gray-600/30"   },
  FULL:         { bg: "bg-emerald-600/20", text: "text-emerald-400", border: "border-emerald-500/20"},
  MASTER:       { bg: "bg-emerald-600/20", text: "text-emerald-400", border: "border-emerald-500/20"},
};

export default async function BomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bom = await getBomWithResolvedParts(id);
  if (!bom) notFound();

  const isFullBom = bom.category === "FULL" || bom.category === "MASTER";
  const childBomGroups: any[] = (bom as any).childBomGroups || [];
  const grandTotal = bom.parts.reduce((sum: number, part: any) => sum + calcPartPrice(part), 0);
  const catColor = CATEGORY_COLORS[bom.category] || CATEGORY_COLORS["OTHERS"];

  // Format display title
  const series = bom.series || "";
  let coreModel = bom.modelName;
  if (coreModel.includes(" • ") || coreModel.includes(" | ")) {
    const p = coreModel.split(/[|•]/).map((s: string) => s.trim());
    coreModel = p.length >= 3 ? p[1] : p.length === 2 ? p[1] : coreModel;
  }
  coreModel = coreModel.replace(/[\s•|]+v?\d+.*$/i, "").replace(/^v\d+/i, "").trim();
  const displayTitle = series ? `${series} • ${coreModel} • v${bom.version}` : `${coreModel} • v${bom.version}`;

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href={isFullBom ? "/" : "/boms/intermediate"}
          className="btn-ghost p-2"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold text-white">{displayTitle}</h1>
            <span className={`text-[10px] px-2 py-1 rounded-md font-bold uppercase ${catColor.bg} ${catColor.text} border ${catColor.border}`}>
              {bom.category}
            </span>
          </div>
          <div className="flex gap-4 mt-1">
            {bom.series && <p className="text-gray-500 text-xs">Series: <span className="text-gray-300">{bom.series}</span></p>}
            {bom.topPanel && <p className="text-gray-500 text-xs">Top Panel: <span className="text-gray-300">{bom.topPanel}</span></p>}
            {bom.doorProfile && <p className="text-gray-500 text-xs">Door Profile: <span className="text-gray-300">{bom.doorProfile}</span></p>}
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-purple-600/20 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-white">{bom.parts.length}</p>
            <p className="text-gray-500 text-xs">Total Parts</p>
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-600/20 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-white">
              {bom.parts.reduce((a: number, p: any) => a + p.rawMaterials.length, 0)}
            </p>
            <p className="text-gray-500 text-xs">Raw Materials</p>
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 flex items-center justify-center shrink-0">
            <Box className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-white">
              {new Set(bom.parts.map((p: any) => p.declaredHead)).size}
            </p>
            <p className="text-gray-500 text-xs">Unique Heads</p>
          </div>
        </div>
        {/* Grand Total Cost */}
        <div className="bg-gradient-to-br from-emerald-950/60 to-gray-900 border border-emerald-800/40 rounded-2xl p-5 flex items-center gap-4 col-span-2 md:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-emerald-600/20 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-xl font-black text-emerald-400">
              ৳{grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-gray-500 text-xs">Total Material Cost</p>
          </div>
        </div>
      </div>

      {/* ── FULL BOM: Sub-BOM Price Breakdown ─────────────────────────── */}
      {isFullBom && childBomGroups.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl mb-8">
          <div className="px-6 py-4 border-b border-gray-800 bg-gray-800/20 flex items-center justify-between">
            <h2 className="font-bold text-white text-lg flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              Price Breakdown by Sub-BOM
            </h2>
            <span className="text-xs text-gray-500 font-mono">
              Grand Total: <span className="text-emerald-400 font-bold">
                ৳{grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-800 text-gray-500 font-bold uppercase tracking-wider text-xs bg-gray-900/50">
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Sub-BOM</th>
                  <th className="px-6 py-3 text-center">Parts</th>
                  <th className="px-6 py-3 text-right">Sub-Total Cost</th>
                  <th className="px-6 py-3 text-right w-28">% of Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {childBomGroups.map((grp: any) => {
                  const pct = grandTotal > 0 ? (grp.totalPrice / grandTotal) * 100 : 0;
                  const gc = CATEGORY_COLORS[grp.category] || CATEGORY_COLORS["OTHERS"];
                  return (
                    <tr key={grp.id} className="hover:bg-gray-800/20 transition-colors">
                      <td className="px-6 py-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${gc.bg} ${gc.text} border ${gc.border}`}>
                          {grp.category}
                        </span>
                      </td>
                      <td className="px-6 py-3">
                        <Link href={`/boms/${grp.id}`} className="text-gray-200 hover:text-blue-400 font-medium transition-colors flex items-center gap-1 group">
                          {grp.modelName}
                          <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Link>
                      </td>
                      <td className="px-6 py-3 text-center">
                        <span className="bg-gray-800 text-white text-xs px-2 py-0.5 rounded-md font-bold">{grp.partsCount}</span>
                      </td>
                      <td className="px-6 py-3 text-right font-bold text-emerald-400 font-mono">
                        ৳{grp.totalPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 bg-gray-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                          <span className="text-gray-400 text-xs w-10 text-right">{pct.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {/* Grand Total row */}
                <tr className="border-t-2 border-emerald-800/40 bg-emerald-950/20">
                  <td colSpan={3} className="px-6 py-3 text-xs font-black text-gray-400 uppercase tracking-widest">
                    Grand Total
                  </td>
                  <td className="px-6 py-3 text-right font-black text-emerald-400 text-base font-mono">
                    ৳{grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-3 text-right text-gray-500 text-xs">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Total Parts List Summary */}
      {bom.parts.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl mb-8">
          <div className="px-6 py-4 border-b border-gray-800 bg-gray-800/20">
            <h2 className="font-bold text-white text-lg flex items-center gap-2">
              <Package className="w-5 h-5 text-purple-400" />
              Total Parts List
            </h2>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto scrollbar-thin">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="sticky top-0 bg-gray-900 z-10">
                <tr className="border-b border-gray-800 text-gray-500 font-bold uppercase tracking-wider text-xs">
                  <th className="px-6 py-4">#</th>
                  <th className="px-6 py-4">Part Name</th>
                  <th className="px-6 py-4">Part Code</th>
                  <th className="px-6 py-4">Declared Head</th>
                  <th className="px-6 py-4">Segment Name</th>
                  <th className="px-6 py-4">Dimension</th>
                  <th className="px-6 py-4 text-center">Materials</th>
                  <th className="px-6 py-4 text-right">Part Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {bom.parts.map((part: any, index: number) => {
                  const partPrice = calcPartPrice(part);
                  return (
                    <tr key={part.id} className="hover:bg-gray-800/20 transition-colors">
                      <td className="px-6 py-3 text-gray-500 font-mono">{index + 1}</td>
                      <td className="px-6 py-3 font-semibold text-gray-200">{part.partName}</td>
                      <td className="px-6 py-3">
                        {part.partCode ? (
                          <span className="bg-blue-600/10 text-blue-400 px-2 py-0.5 rounded border border-blue-600/20 font-mono text-[10px]">
                            {part.partCode}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-6 py-3">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-600/10 text-blue-400 font-bold uppercase border border-blue-600/20">
                          {part.declaredHead}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-gray-400">{part.segmentName || "—"}</td>
                      <td className="px-6 py-3 text-gray-400">{part.recipeDimension || "—"}</td>
                      <td className="px-6 py-3 text-center">
                        <span className="text-white font-bold bg-gray-800 px-2 py-1 rounded-md">
                          {part.rawMaterials.length}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <span className={`font-bold font-mono text-sm ${partPrice > 0 ? "text-emerald-400" : "text-gray-600"}`}>
                          {partPrice > 0
                            ? partPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                            : "—"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {/* Parts list sub-total */}
              <tfoot className="sticky bottom-0 bg-gray-900 border-t border-gray-700">
                <tr>
                  <td colSpan={7} className="px-6 py-3 text-xs font-black text-gray-500 uppercase tracking-widest text-right">Total</td>
                  <td className="px-6 py-3 text-right font-black text-emerald-400 font-mono">
                    ৳{grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Raw Materials Breakdown */}
      <h2 className="font-bold text-white text-xl mb-4 flex items-center gap-2">
        <Layers className="w-6 h-6 text-emerald-400" />
        Raw Materials Breakdown
      </h2>
      <div className="space-y-8">
        {bom.parts.map((part: any) => {
          const recipeSum = part.rawMaterials.reduce((sum: number, rm: any) => sum + (Number(rm.recipe) || 0), 0);
          const scale = recipeSum > 1.1 ? 100 : 1;
          const partPrice = calcPartPrice(part);

          return (
            <div key={part.id} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl">
              <div className="px-6 py-5 bg-gray-800/30 border-b border-gray-800 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-white text-lg">{part.partName}</h3>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-blue-600/10 text-blue-400 font-bold uppercase border border-blue-600/20">
                      {part.declaredHead}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-1.5">
                    <p className="text-gray-500 text-xs">
                      Segment: <span className="text-gray-400 font-medium">{part.segmentName || "General"}</span>
                    </p>
                    {part.recipeDimension && (
                      <p className="text-gray-500 text-xs">
                        Dimension: <span className="text-gray-400 font-medium">{part.recipeDimension}</span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-emerald-400 text-xl font-black font-mono">
                    {partPrice > 0
                      ? `৳${partPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : "—"}
                  </p>
                  <p className="text-gray-600 text-[10px] uppercase font-bold tracking-widest">Part Price</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-500 font-bold uppercase tracking-widest bg-gray-900/50">
                      <th className="px-6 py-4">SL</th>
                      <th className="px-6 py-4">Material Name</th>
                      <th className="px-6 py-4">Item Code</th>
                      <th className="px-6 py-4">SFG Code</th>
                      <th className="px-6 py-4 text-center">Qty</th>
                      <th className="px-6 py-4 text-center">Consumption</th>
                      <th className="px-6 py-4 text-right">Total</th>
                      <th className="px-6 py-4 text-center">Allowance %</th>
                      <th className="px-6 py-4 text-center">Cons. (Oracle)</th>
                      <th className="px-6 py-4 text-center">UOM</th>
                      <th className="px-6 py-4 text-center">Rate</th>
                      <th className="px-6 py-4 text-right">Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/50">
                    {part.rawMaterials.map((rm: any) => {
                      // Compute oracle consumption with proper fallback chain
                      const liveBomCons =
                        rm.total != null && rm.recipe != null
                          ? Number(rm.total) * Number(rm.recipe) / scale
                          : rm.rmConsumptionBom != null
                            ? Number(rm.rmConsumptionBom)
                            : null;

                      const liveOracleCons =
                        liveBomCons != null && rm.allowancePercent != null
                          ? liveBomCons * (Number(rm.allowancePercent) / 100)
                          : rm.rmConsumptionOracle != null
                            ? Number(rm.rmConsumptionOracle)
                            : 0;

                      const rate = Number(rm.rawMaterialMaster?.rate) || 0;
                      const price = liveOracleCons * rate;

                      return (
                        <tr key={rm.id} className="hover:bg-gray-800/20 transition-colors group">
                          <td className="px-6 py-4 text-gray-500 font-mono">{rm.sl || "—"}</td>
                          <td className="px-6 py-4">
                            <p className="text-gray-200 font-semibold group-hover:text-white transition-colors">
                              {rm.rawMaterialName || "—"}
                            </p>
                          </td>
                          <td className="px-6 py-4 text-gray-400 font-mono tracking-tight">{rm.itemCode || "—"}</td>
                          <td className="px-6 py-4 text-gray-500 font-mono">{rm.sfgCode || "—"}</td>
                          <td className="px-6 py-4 text-center text-gray-300 font-medium">{rm.qty ?? "—"}</td>
                          <td className="px-6 py-4 text-center text-gray-300 font-medium">{rm.consumption ?? "—"}</td>
                          <td className="px-6 py-4 text-right">
                            <span className="text-emerald-400 font-bold text-sm bg-emerald-400/5 px-2 py-1 rounded border border-emerald-400/10">
                              {rm.total ?? "—"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center text-gray-400">
                            {rm.allowancePercent !== null ? `${rm.allowancePercent}%` : "—"}
                          </td>
                          <td className="px-6 py-4 text-center text-gray-300 font-medium">
                            {liveOracleCons ? liveOracleCons.toFixed(6) : "—"}
                          </td>
                          <td className="px-6 py-4 text-center text-gray-500 uppercase font-bold">{rm.uom || "—"}</td>
                          <td className="px-6 py-4 text-center">
                            <span className={rate > 0 ? "text-gray-300" : "text-gray-600"}>
                              {rate > 0 ? `৳${rate.toFixed(2)}` : "—"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className={`font-bold font-mono ${price > 0 ? "text-yellow-400" : "text-gray-600"}`}>
                              {price > 0 ? `৳${price.toFixed(4)}` : "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {part.rawMaterials.length === 0 && (
                      <tr>
                        <td colSpan={12} className="px-6 py-12 text-center text-gray-600 italic">
                          No raw materials listed for this part.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {bom.parts.length === 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl py-24 text-center">
            <Package className="w-16 h-16 text-gray-800 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">No Parts Found</h3>
            <p className="text-gray-500 max-w-sm mx-auto mb-8">
              This BOM doesn&apos;t have any parts assigned to it yet.
            </p>
            <Link
              href={`/parts/new?bomId=${bom.id}&model=${encodeURIComponent(bom.modelName)}&version=${encodeURIComponent(bom.version)}&door=${encodeURIComponent(bom.doorProfile)}`}
              className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20"
            >
              Add First Part
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
