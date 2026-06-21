"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Layers, Loader2, Search, Check } from "lucide-react";
import { toast } from "react-hot-toast";

type Series = {
  name: string;
  _count?: {
    parts: number;
    sfgs: number;
    boms: number;
  };
};

export default function SeriesManagementPage() {
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchSeries();
  }, []);

  const fetchSeries = async () => {
    try {
      const res = await fetch("/api/series");
      const data = await res.json();
      setSeries(Array.isArray(data) ? data : []);
    } catch (e) {
      toast.error("Failed to fetch series");
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (!res.ok) throw new Error("Failed to add series");
      toast.success("Series added successfully");
      setNewName("");
      fetchSeries();
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`Are you sure you want to delete series "${name}"? This might break existing data if parts are still linked to it.`)) return;
    try {
      const res = await fetch("/api/series", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed to delete series");
      toast.success("Series deleted");
      fetchSeries();
    } catch (e) {
      toast.error(String(e));
    }
  };

  const filteredSeries = series.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-10">
        <div className="w-12 h-12 rounded-2xl bg-purple-600/10 flex items-center justify-center">
          <Layers className="w-6 h-6 text-purple-500" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-white">Series Management</h1>
          <p className="text-gray-400">Add or manage global series used across the application</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Add New Series */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6">
            <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Add New Series</h2>
            <div className="space-y-4">
              <input
                className="input-base w-full"
                placeholder="e.g. 500 Series"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              />
              <button
                onClick={handleAdd}
                disabled={saving || !newName.trim()}
                className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Add Series
              </button>
            </div>
          </div>
        </div>

        {/* Series List */}
        <div className="md:col-span-2 space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 min-h-[400px]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest">Global Series List</h2>
              <div className="relative w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                <input
                  className="input-base w-full pl-9 py-1.5 text-xs"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="text-xs font-medium">Loading series...</p>
              </div>
            ) : filteredSeries.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredSeries.map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center justify-between p-4 bg-gray-800/50 border border-gray-700/50 rounded-2xl hover:border-purple-500/30 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)]" />
                      <span className="font-bold text-white">{s.name}</span>
                    </div>
                    <button
                      onClick={() => handleDelete(s.name)}
                      className="p-2 text-gray-600 hover:text-red-400 hover:bg-red-900/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-gray-600 italic">
                <p>No series found.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
