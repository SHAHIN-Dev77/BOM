"use client";

import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";

export default function DeleteRMButton({ itemCode }: { itemCode: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete Raw Material "${itemCode}"?`)) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/raw-materials/${encodeURIComponent(itemCode)}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to delete material");
      }

      toast.success("Material deleted successfully");
      router.refresh();
    } catch (error) {
      toast.error("Error: Failed to delete material. Only superusers can perform this action.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-2 text-red-500/30 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all disabled:opacity-50"
      title="Delete Material"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
    </button>
  );
}
