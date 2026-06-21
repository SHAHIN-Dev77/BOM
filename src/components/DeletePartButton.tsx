"use client";

import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";

export default function DeletePartButton({ partId, allIds }: { partId: string; allIds?: string[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this part? This action cannot be undone.")) {
      return;
    }

    setLoading(true);
    try {
      // Use batch delete if multiple IDs are provided, otherwise single delete
      const useBatch = allIds && allIds.length > 1;
      const url = useBatch ? "/api/parts/batch-delete" : `/api/parts/${partId}`;
      const method = useBatch ? "POST" : "DELETE";
      const body = useBatch ? JSON.stringify({ ids: allIds }) : null;

      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete part");
      }

      toast.success("Part deleted successfully");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete part. Only superusers can delete parts.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-1.5 rounded-lg bg-red-600/10 text-red-500 hover:bg-red-600/20 border border-red-600/20 transition-all disabled:opacity-50 flex items-center justify-center"
      title="Delete Part"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
    </button>
  );
}
