"use client";

import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";

export default function DeleteSFGButton({ sfgCode }: { sfgCode: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete SFG "${sfgCode}"? This will also remove all its material breakdown items.`)) {
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/sfg/${encodeURIComponent(sfgCode)}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to delete SFG");
      }

      toast.success("SFG deleted successfully");
      router.refresh();
    } catch (error) {
      toast.error("Error: Failed to delete SFG. Only superusers can perform this action.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-3 text-red-500/30 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all disabled:opacity-50"
      title="Delete SFG"
    >
      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
    </button>
  );
}
