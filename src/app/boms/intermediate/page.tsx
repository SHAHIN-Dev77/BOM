import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { auth } from "@/auth";
import DeleteBOMButton from "@/components/DeleteBOMButton";
import { Layers, Eye, Pencil, ArrowLeft, Thermometer, Zap, Box, DoorOpen, MoreHorizontal, Download, Layout, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

const INTERMEDIATE_CATEGORIES = ["STRUCTURAL", "DOOR_PROFILE", "TOP_PANEL", "COOLING", "ELECTRICAL", "OTHERS"];

const categoryMeta: Record<string, { label: string; color: string; icon: any }> = {
  COOLING:      { label: "Cooling",      color: "blue",   icon: Thermometer },
  ELECTRICAL:   { label: "Electrical",   color: "yellow", icon: Zap },
  STRUCTURAL:   { label: "Structural",   color: "purple", icon: Box },
  TOP_PANEL:    { label: "Top Panel",    color: "emerald", icon: Layout },
  DOOR_PROFILE: { label: "Door Profile", color: "teal",   icon: DoorOpen },
  OTHERS:       { label: "Others",       color: "gray",   icon: MoreHorizontal },
};

export default async function IntermediateDashboardPage() {
  const session = await auth();
  
  const userRole = (session?.user as any)?.role;
  const userAllowedSeries = (session?.user as any)?.allowedSeries;
  const userId = (session?.user as any)?.id;

  const isSuperUser = userRole === "SUPERUSER";
  const hasAllAccess = userAllowedSeries === "*";

  const rawBoms = await prisma.bomMaster.findMany({
    where: { 
      category: { in: INTERMEDIATE_CATEGORIES },
      ...(!isSuperUser && !hasAllAccess ? {
        OR: [
          { updatedById: userId },
          { series: { in: userAllowedSeries?.split(",").map((s: string) => s.trim()).filter(Boolean) || [] } }
        ]
      } : {})
    },
    orderBy: { updatedAt: "desc" },
  });

  const { getBomWithResolvedParts, calcPartPrice } = await import("@/lib/bom-utils");
  const boms = await Promise.all(
    rawBoms.map(bom => getBomWithResolvedParts(bom.id))
  ) as any[];

  // Group by category
  const grouped = INTERMEDIATE_CATEGORIES.reduce((acc, cat) => {
    acc[cat] = boms.filter((b: any) => b.category === cat);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/" className="btn-ghost p-2">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Sub-Assembly BOMs</h1>
          <p className="text-gray-400 text-sm">View and edit your categorized sub-assembly Bill of Materials</p>
        </div>
        <div className="ml-auto flex gap-3">
          <Link href="/builder/intermediate" className="btn-primary flex items-center gap-2 text-sm">
            <Layers className="w-4 h-4" /> New Sub-Assembly BOM
          </Link>
          {isSuperUser && (
            <Link href="/admin/users" className="bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border border-blue-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Access Panel
            </Link>
          )}
        </div>
      </div>

      <div className="space-y-8">
        {INTERMEDIATE_CATEGORIES.map((cat) => {
          const meta = categoryMeta[cat];
          const Icon = meta.icon;
          const catBoms = grouped[cat];
          const colorBg = `bg-${meta.color}-600/10`;
          const colorBorder = `border-${meta.color}-500/30`;
          const colorText = `text-${meta.color}-400`;

          return (
            <div key={cat} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-800 bg-gray-800/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg ${colorBg} flex items-center justify-center`}>
                    <Icon className={`w-4 h-4 ${colorText}`} />
                  </div>
                  <h2 className="font-bold text-white">{meta.label} BOMs</h2>
                  <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">{catBoms.length}</span>
                </div>
                <Link
                  href={`/builder/intermediate?category=${cat}`}
                  className={`text-xs border ${colorBorder} ${colorText} px-3 py-1 rounded-lg hover:opacity-80 transition-opacity`}
                >
                  + New {meta.label} BOM
                </Link>
              </div>

              {catBoms.length === 0 ? (
                <div className="px-6 py-10 text-center text-gray-600 italic text-sm">
                  No {meta.label} BOMs created yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-800">
                  {catBoms.map((bom: any) => {
                    const totalRMs = bom.parts.reduce((a: number, p: any) => a + p.rawMaterials.length, 0);
                    return (
                      <div key={bom.id} className="px-6 py-4 hover:bg-gray-800/40 transition-all">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-white text-sm">
                                {(() => {
                                  const series = bom.series || "500";
                                  const version = bom.version || "0101";
                                  let coreModel = bom.modelName;

                                  // 1. Extract middle part if already formatted
                                  if (coreModel.includes(" • ") || coreModel.includes(" | ")) {
                                    const parts = coreModel.split(/[|•]/).map((p: string) => p.trim());
                                    if (parts.length >= 3) coreModel = parts[1];
                                    else if (parts.length === 2) coreModel = parts[1];
                                  }

                                  // 2. Aggressively strip any version info (v0101, v 0101, 0101)
                                  // This regex looks for 'v' or space followed by version-like patterns
                                  coreModel = coreModel.replace(/[\s•|]+v?\d+.*$/i, "").replace(/^v\d+/i, "").trim();

                                  return `${series} • ${coreModel} • v${version}`;
                                })()}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 mt-1">
                            <div className="flex gap-4 mt-1">
                              {bom.series && <p className="text-gray-500 text-xs">Series: {bom.series}</p>}
                              {bom.topPanel && <p className="text-gray-500 text-xs">Top Panel: {bom.topPanel}</p>}
                              {bom.doorProfile && <p className="text-gray-500 text-xs">Door: {bom.doorProfile}</p>}
                            </div>
                              {bom.updatedBy && (
                                <>
                                  <span className="text-gray-700">•</span>
                                  <p className="text-gray-500 text-xs flex items-center gap-1">
                                    Last update by <span className="text-blue-400 font-bold">{bom.updatedBy.name || bom.updatedBy.hrmsId}</span> at {bom.updatedAt.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="text-emerald-400 text-sm font-bold font-mono">
                                ৳{bom.parts.reduce((sum: number, part: any) => sum + calcPartPrice(part), 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </p>
                              <p className="text-gray-500 text-xs uppercase tracking-wider font-bold">Total Price</p>
                            </div>
                            <div className="text-right">
                              <p className="text-white text-sm font-medium">{bom.parts.length}</p>
                              <p className="text-gray-500 text-xs">parts</p>
                            </div>
                            <div className="text-right">
                              <p className="text-white text-sm font-medium">{totalRMs}</p>
                              <p className="text-gray-500 text-xs">raw materials</p>
                            </div>
                            <div className="flex gap-2">
                              <Link
                                href={`/boms/${bom.id}`}
                                className="btn-ghost text-xs px-3 py-1.5 flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" /> View
                              </Link>
                              <Link
                                href={`/builder/intermediate/${bom.id}`}
                                className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5"
                              >
                                <Pencil className="w-3.5 h-3.5" /> Edit
                              </Link>
                              <Link
                                href={`/generate?model=${encodeURIComponent(bom.modelName)}&version=${encodeURIComponent(bom.version)}&door=${encodeURIComponent(bom.doorProfile || '')}&series=${encodeURIComponent(bom.series || '')}&topPanel=${encodeURIComponent(bom.topPanel || '')}`}
                                className="btn-success text-xs px-3 py-1.5 flex items-center gap-1.5 shadow-lg shadow-emerald-600/10"
                              >
                                <Download className="w-3.5 h-3.5" /> Export Excel
                              </Link>
                              {isSuperUser && <DeleteBOMButton bomId={bom.id} />}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

