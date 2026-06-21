"use client";

import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export default function DeleteBOMButton({ bomId }: { bomId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this entire BOM? This action cannot be undone.")) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/boms/${bomId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to delete BOM");
      }

      router.refresh();
    } catch (error) {
      alert("Error: Failed to delete BOM. Only superusers can delete BOMs.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-1.5 rounded-lg bg-red-600/10 text-red-500 hover:bg-red-600/20 border border-red-600/20 transition-all disabled:opacity-50"
      title="Delete BOM"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
    </button>
  );
}
