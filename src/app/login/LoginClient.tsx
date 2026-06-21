"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";

export default function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const signupSuccess = searchParams.get("signup") === "success";

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const hrmsId = formData.get("hrmsId");
    const password = formData.get("password");

    try {
      const result = await signIn("credentials", {
        hrmsId,
        password,
        redirect: false,
      });

      if (result?.error) {
        throw new Error("Invalid email or password");
      }

      router.push("/");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gray-950">
      <div className="w-full max-w-md">
        <div className="bg-gray-900 border border-gray-800 rounded-3xl p-8 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 bg-blue-600/20 rounded-2xl flex items-center justify-center mb-4 border border-blue-500/20">
              <LogIn className="w-6 h-6 text-blue-500" />
            </div>
            <h1 className="text-2xl font-bold text-white">Sign In</h1>
            <p className="text-gray-400 text-sm text-center mt-2">Access your BOM Dashboard</p>
          </div>

          {signupSuccess && (
            <div className="mb-6 bg-emerald-900/30 border border-emerald-600/40 rounded-xl px-4 py-3 text-emerald-300 text-xs">
              Account created successfully! Please sign in.
            </div>
          )}

          {error && (
            <div className="mb-6 bg-red-900/30 border border-red-600/40 rounded-xl px-4 py-3 text-red-300 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-gray-500 mb-2 font-medium">HRMS Id</label>
              <input 
                name="hrmsId"
                required
                className="input-base w-full py-3" 
                placeholder="e.g. 10245" 
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-2 font-medium">Password</label>
              <input 
                name="password"
                type="password"
                required
                className="input-base w-full py-3" 
                placeholder="••••••••" 
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-gray-500">
            Don't have an account?{" "}
            <Link href="/signup" className="text-blue-500 hover:underline font-medium">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
