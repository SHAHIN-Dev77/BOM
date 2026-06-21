"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Tag, Loader2, Search } from "lucide-react";
import { toast } from "react-hot-toast";

type Category = {
  name: string;
};

export default function SfgCategoryManagementPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/sfg-categories");
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
    } catch (e) {
      toast.error("Failed to fetch categories");
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/sfg-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim().toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errorMsg = data.details ? `${data.error}: ${data.details}` : (data.error || "Failed to add category");
        throw new Error(errorMsg);
      }
      toast.success("Category added successfully");
      setNewName("");
      fetchCategories();
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`Are you sure you want to delete category "${name}"? This will not delete SFGs using this category, but the auto-fill will stop working for them.`)) return;
    try {
      const res = await fetch("/api/sfg-categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed to delete category");
      toast.success("Category deleted");
      fetchCategories();
    } catch (e) {
      toast.error(String(e));
    }
  };

  const filteredCategories = categories.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-10">
        <div className="w-12 h-12 rounded-2xl bg-blue-600/10 flex items-center justify-center">
          <Tag className="w-6 h-6 text-blue-500" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-white">SFG Category Management</h1>
          <p className="text-gray-400">Define categories (e.g. PP, SP) for auto-generating sequential versions</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Add New Category */}
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6">
            <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Add New Category</h2>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] text-gray-600 font-bold uppercase mb-1 block ml-1">Prefix Name</label>
                <input
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-white focus:border-blue-500 outline-none transition-all font-bold placeholder:text-gray-800 uppercase"
                  placeholder="e.g. PP"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                />
              </div>
              <button
                onClick={handleAdd}
                disabled={saving || !newName.trim()}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Add Category
              </button>
            </div>
          </div>
        </div>

        {/* Categories List */}
        <div className="md:col-span-2 space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 min-h-[400px]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest">Active Categories</h2>
              <div className="relative w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                <input
                  className="w-full bg-gray-950 border border-gray-800 rounded-lg pl-9 pr-4 py-1.5 text-xs text-white focus:border-blue-500 outline-none transition-all"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="text-xs font-medium">Loading categories...</p>
              </div>
            ) : filteredCategories.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredCategories.map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between p-4 bg-gray-800/50 border border-gray-700/50 rounded-2xl hover:border-blue-500/30 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                      <span className="font-bold text-white tracking-widest">{c.name}</span>
                    </div>
                    <button
                      onClick={() => handleDelete(c.name)}
                      className="p-2 text-gray-600 hover:text-red-400 hover:bg-red-900/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-gray-600 italic">
                <p>No categories found.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
