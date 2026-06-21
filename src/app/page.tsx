import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { FilePlus2, FileSpreadsheet, Layers, Package, ChevronRight, Eye, Download } from "lucide-react";
import { auth } from "@/auth";
import DeleteBOMButton from "@/components/DeleteBOMButton";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();

  try {
    const userRole = (session?.user as any)?.role;
    const userAllowedSeries = (session?.user as any)?.allowedSeries;
    const userId = (session?.user as any)?.id;

    const isSuperUser = userRole === "SUPERUSER";
    const hasAllAccess = userAllowedSeries === "*";

    const rawBoms = await prisma.bomMaster.findMany({
      where: { 
        category: "FULL",
      ...(!isSuperUser && !hasAllAccess ? {
        OR: [
          { updatedById: userId },
          { series: { in: userAllowedSeries?.split(",").map((s: string) => s.trim()).filter(Boolean) || [] } }
        ]
      } : {})
      },
      orderBy: { createdAt: "desc" },
    });

    const { getBomWithResolvedParts, calcPartPrice } = await import("@/lib/bom-utils");
    const boms = await Promise.all(
      rawBoms.map(bom => getBomWithResolvedParts(bom.id))
    ) as any[];

    const totalSystemParts = await prisma.part.count();
    const totalSystemRMs = await prisma.rawMaterialMaster.count();

    return (
      <div className="p-8 max-w-7xl mx-auto">
        {/* Hero */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-1">Master BOMs Dashboard</h1>
          <p className="text-gray-400 text-sm">Manage your final assembly Bill of Materials</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: "Master BOMs", value: boms.length, color: "blue", icon: Layers },
            { label: "Parts Library", value: totalSystemParts, color: "purple", icon: Package },
            { label: "RM Library", value: totalSystemRMs, color: "emerald", icon: FilePlus2 },
          ].map(({ label, value, color, icon: Icon }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl bg-${color}-600/20 flex items-center justify-center`}>
                <Icon className={`w-6 h-6 text-${color}-400`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-gray-400 text-sm">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <Link
            href="/parts/new"
            className="group bg-blue-600/10 hover:bg-blue-600/20 border border-blue-600/30 rounded-2xl p-6 flex items-center gap-4 transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FilePlus2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="font-semibold text-white">Add New Part</p>
              <p className="text-gray-400 text-sm">Input raw materials for a part</p>
            </div>
            <ChevronRight className="w-5 h-5 text-blue-400 ml-auto group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            href="/generate"
            className="group bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-600/30 rounded-2xl p-6 flex items-center gap-4 transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileSpreadsheet className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="font-semibold text-white">Generate BOM Excel</p>
              <p className="text-gray-400 text-sm">Export full BOM as Excel file</p>
            </div>
            <ChevronRight className="w-5 h-5 text-emerald-400 ml-auto group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* BOM List */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between">
            <h2 className="font-semibold text-white">Master BOMs</h2>
            <div className="flex items-center gap-3">
              <Link href="/bom-vault" className="text-xs text-blue-400 hover:text-blue-300 border border-blue-500/30 px-3 py-1 rounded-lg transition-colors">
                View BOM Vault →
              </Link>
              <span className="text-gray-500 text-sm">{boms.length} entries</span>
            </div>
          </div>

          {boms.length === 0 ? (
            <div className="py-16 text-center">
              <Layers className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-400">No BOMs yet. Add your first part to get started.</p>
              <Link href="/parts/new" className="btn-primary mt-4 inline-flex items-center gap-2">
                <FilePlus2 className="w-4 h-4" /> Add First Part
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-800">
              {boms.map((bom) => (
                <div key={bom.id} className="px-6 py-4 hover:bg-gray-800/50 transition-all">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-white text-sm">
                          {(() => {
                            const series = bom.series || "500";
                            const version = bom.version || "0101";
                            let coreModel = bom.modelName;

                            if (coreModel.includes(" • ") || coreModel.includes(" | ")) {
                              const parts = coreModel.split(/[|•]/).map((p: string) => p.trim());
                              if (parts.length >= 3) coreModel = parts[1];
                              else if (parts.length === 2) coreModel = parts[1];
                            }
                            coreModel = coreModel.replace(/[\s•|]+v?\d+.*$/i, "").replace(/^v\d+/i, "").trim();

                            return `${series} • ${coreModel} • v${version}`;
                          })()}
                        </p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase ${
                          bom.category === "FULL" ? "bg-emerald-600/20 text-emerald-400 border border-emerald-500/20" :
                          bom.category === "COOLING" ? "bg-blue-600/20 text-blue-400 border border-blue-500/20" :
                          bom.category === "ELECTRICAL" ? "bg-yellow-600/20 text-yellow-400 border border-yellow-500/20" :
                          bom.category === "STRUCTURAL" ? "bg-purple-600/20 text-purple-400 border border-purple-500/20" :
                          "bg-gray-800 text-gray-500 border border-gray-700"
                        }`}>
                          {bom.category}
                        </span>
                      </div>
                      <div className="flex gap-4">
                        {bom.series && <p className="text-gray-500 text-xs mt-0.5">Series: {bom.series}</p>}
                        {bom.topPanel && <p className="text-gray-500 text-xs mt-0.5">Top Panel: {bom.topPanel}</p>}
                        {bom.doorProfile && <p className="text-gray-500 text-xs mt-0.5">Door: {bom.doorProfile}</p>}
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
                        <p className="text-white text-sm font-medium">
                          {bom.parts.reduce((a: number, p: any) => a + p.rawMaterials.length, 0)}
                        </p>
                        <p className="text-gray-500 text-xs">raw materials</p>
                      </div>
                      <div className="flex gap-2">
                        <Link
                          href={`/boms/${bom.id}`}
                          className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </Link>
                        <Link
                          href={`/parts/new?bomId=${bom.id}&model=${encodeURIComponent(bom.modelName)}&version=${encodeURIComponent(bom.version)}&door=${encodeURIComponent(bom.doorProfile || '')}&series=${encodeURIComponent(bom.series || '')}&topPanel=${encodeURIComponent(bom.topPanel || '')}`}
                          className="btn-ghost text-xs px-3 py-1.5"
                        >
                          Add Part
                        </Link>
                        <Link
                          href={`/generate?model=${encodeURIComponent(bom.modelName)}&version=${encodeURIComponent(bom.version)}&door=${encodeURIComponent(bom.doorProfile || '')}&series=${encodeURIComponent(bom.series || '')}&topPanel=${encodeURIComponent(bom.topPanel || '')}`}
                          className="btn-success text-xs px-3 py-1.5 flex items-center gap-1.5 shadow-lg shadow-emerald-600/10"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export Excel
                        </Link>
                        {isSuperUser && <DeleteBOMButton bomId={bom.id} />}
                      </div>
                    </div>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  } catch (error: any) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold text-red-500">Error loading dashboard</h1>
        <pre className="mt-4 p-4 bg-gray-900 border border-gray-800 rounded-xl overflow-auto text-xs text-red-400">
          {error?.stack || String(error)}
        </pre>
      </div>
    );
  }
}
