import { Box, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function BuilderPage() {
  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-white mb-2">BOM Builder</h1>
        <p className="text-gray-400">
          Assemble version-wise full Master BOM reports from your BOM Vault entries
        </p>
      </div>

      <div className="max-w-lg">
        {/* Full BOM */}
        <div className="bg-gray-900 border border-gray-800 rounded-3xl p-8 hover:border-emerald-500/30 transition-all group">
          <div className="w-14 h-14 rounded-2xl bg-emerald-600/10 flex items-center justify-center mb-6">
            <Box className="w-8 h-8 text-emerald-500" />
          </div>
          <h2 className="text-xl font-bold text-white mb-3">Assemble Full BOM</h2>
          <p className="text-gray-400 text-sm mb-8 leading-relaxed">
            Combine existing BOM Vault entries and optionally select individual parts from the
            library to generate a final Master BOM report.
          </p>
          <Link
            href="/builder/full"
            className="flex items-center justify-between bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl font-semibold transition-all group-hover:shadow-[0_0_20px_rgba(5,150,105,0.3)]"
          >
            Assemble Full BOM
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
