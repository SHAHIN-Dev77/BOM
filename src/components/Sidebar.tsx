"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FilePlus2, FileSpreadsheet, Layers, LogOut, User, LogIn, Package, Vault, ShieldCheck, Globe, Tag } from "lucide-react";
import { useSession, signOut } from "next-auth/react";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, superOnly: false },
  { href: "/bom-vault", label: "BOM Vault", icon: Vault, superOnly: false },
  { href: "/parts", label: "Parts Library", icon: Package, superOnly: false },
  { href: "/parts/new", label: "Add Part", icon: FilePlus2, superOnly: false },
  { href: "/sfg", label: "SFG Library", icon: FileSpreadsheet, superOnly: false },
  { href: "/raw-materials", label: "Raw Materials", icon: Package, superOnly: false },
  { href: "/builder", label: "BOM Builder", icon: Layers, superOnly: false },
  { href: "/generate", label: "Generate BOM", icon: FileSpreadsheet, superOnly: false },
  { href: "/global-changes", label: "Global Operations", icon: Globe, superOnly: false },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isSuperUser = (session?.user as any)?.role === "SUPERUSER";

  if (!mounted) {
    return (
      <aside className="w-64 shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col min-h-screen opacity-0 animate-pulse">
        {/* Skeleton or Empty space */}
      </aside>
    );
  }

  return (
    <aside className="w-64 shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col min-h-screen">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base leading-tight">BOM Studio</h1>
            <p className="text-gray-500 text-xs">Bill of Materials</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <nav className="px-3 py-4 space-y-1">
          {navItems
            .filter(item => !item.superOnly || isSuperUser)
            .map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                  ${active
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                    : "text-gray-400 hover:text-white hover:bg-gray-800"
                  }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        {isSuperUser && (
          <div className="px-3 py-4 space-y-2">
            <p className="px-3 text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Admin Panel</p>
            <Link
              href="/admin/users"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                ${pathname === "/admin/users"
                  ? "bg-purple-600 text-white shadow-lg shadow-purple-600/20"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
                }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Access Control
            </Link>
            <Link
              href="/admin/series"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                ${pathname === "/admin/series"
                  ? "bg-purple-600 text-white shadow-lg shadow-purple-600/20"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
                }`}
            >
              <Layers className="w-4 h-4" />
              Series Management
            </Link>
            <Link
              href="/admin/sfg-categories"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                ${pathname === "/admin/sfg-categories"
                  ? "bg-purple-600 text-white shadow-lg shadow-purple-600/20"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
                }`}
            >
              <Tag className="w-4 h-4" />
              SFG Categories
            </Link>
          </div>
        )}
      </div>

      {/* User Section */}
      <div className="px-3 py-4 border-t border-gray-800 space-y-1">
        {status === "authenticated" ? (
          <div className="space-y-3">
            <div className="px-3 py-2 bg-gray-800/50 rounded-xl border border-gray-700/50">
              <div className="flex items-center gap-3 mb-1">
                <div className="w-7 h-7 rounded-lg bg-gray-700 flex items-center justify-center">
                  <User className="w-4 h-4 text-gray-400" />
                </div>
                <p className="text-xs font-bold text-white truncate">{session.user?.name || (session.user as any)?.hrmsId}</p>
              </div>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${isSuperUser ? "bg-purple-600/20 text-purple-400" : "bg-blue-600/20 text-blue-400"}`}>
                  {(session.user as any).role}
                </span>
              </div>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-900/10 transition-all"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <Link
              href="/login"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-blue-400 hover:text-blue-300 hover:bg-blue-900/10 transition-all"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </Link>
            <Link
              href="/signup"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:text-white hover:bg-gray-800 transition-all"
            >
              <FilePlus2 className="w-4 h-4" />
              Sign Up
            </Link>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-gray-800">
        <p className="text-gray-600 text-[10px]">© 2026 BOM Studio</p>
      </div>
    </aside>
  );
}
