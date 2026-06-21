"use client";

import { useState, useEffect } from "react";
import { Users, Shield, ShieldCheck, Loader2, Search, ShieldAlert, Plus, X } from "lucide-react";

type User = {
  id: string;
  name: string | null;
  hrmsId: string;
  role: string;
  allowedSeries: string | null;
};

export default function UserAccessPanel() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [seriesOptions, setSeriesOptions] = useState<string[]>([]);
  const [newSeriesInput, setNewSeriesInput] = useState("");
  const [addingGlobalSeries, setAddingGlobalSeries] = useState(false);

  const fetchSeries = async () => {
    const res = await fetch("/api/series");
    const data = await res.json();
    if (Array.isArray(data)) {
      setSeriesOptions(data.map((s: any) => s.name));
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchSeries();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      
      if (res.ok && Array.isArray(data)) {
        setUsers(data);
      } else {
        setError(data.error || "Failed to load user list");
        setUsers([]);
      }
    } catch (err) {
      setError("Network error. Please check your connection.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSeries = async (user: User, series: string) => {
    setUpdatingId(user.id);

    let newAllowedSeries: string;

    if (series === "*") {
      newAllowedSeries = "*";
    } else if (user.allowedSeries === "*") {
      // If currently has all access, clicking a specific series restricts them to ONLY that series.
      newAllowedSeries = series;
    } else {
      let seriesArray = user.allowedSeries ? user.allowedSeries.split(",").filter(Boolean) : [];
      if (seriesArray.includes(series)) {
        seriesArray = seriesArray.filter(s => s !== series);
      } else {
        seriesArray.push(series);
      }
      newAllowedSeries = seriesArray.length === seriesOptions.length ? "*" : seriesArray.join(",");
    }

    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowedSeries: newAllowedSeries }),
      });

      if (res.ok) {
        setUsers(users.map(u => u.id === user.id ? { ...u, allowedSeries: newAllowedSeries } : u));
      }
    } catch (error) {
      console.error("Update failed");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleRole = async (user: User) => {
    setUpdatingId(user.id);
    const newRole = user.role === "SUPERUSER" ? "USER" : "SUPERUSER";
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });

      if (res.ok) {
        setUsers(users.map(u => u.id === user.id ? { ...u, role: newRole } : u));
      }
    } catch (error) {
      console.error("Update failed");
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredUsers = users.filter(u => {
    const nameMatch = u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false;
    const idMatch = u.hrmsId?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false;
    return nameMatch || idMatch;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-blue-500" />
            Access Control Panel
          </h1>
          <p className="text-gray-400">Manage user roles and series-wise BOM access</p>
        </div>
        <div className="flex items-center gap-4 bg-gray-900 border border-gray-800 rounded-2xl px-4 py-2">
          <Search className="w-5 h-5 text-gray-500" />
          <input 
            type="text" 
            placeholder="Search HRMS ID or Name..." 
            className="bg-transparent border-none outline-none text-white text-sm w-64"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-3xl overflow-hidden shadow-2xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-800/50 text-gray-400 text-[10px] uppercase font-bold tracking-widest border-b border-gray-800">
              <th className="px-8 py-5">User Identity</th>
              <th className="px-8 py-5">Role</th>
              <th className="px-8 py-5">Series Access</th>
              <th className="px-8 py-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {loading ? (
              <tr>
                <td colSpan={4} className="py-20 text-center">
                  <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
                  <p className="text-gray-500">Loading user database...</p>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={4} className="py-20 text-center">
                  <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-4" />
                  <p className="text-red-400 font-bold">{error}</p>
                  <p className="text-gray-500 text-sm mt-2">
                    {error === "Unauthorized" 
                      ? "You do not have permission to view this list. Try signing out and back in." 
                      : "Please try again later."}
                  </p>
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-20 text-center">
                  <Users className="w-12 h-12 text-gray-800 mx-auto mb-4" />
                  <p className="text-gray-500">No users found matching your criteria</p>
                </td>
              </tr>
            ) : filteredUsers.map((user) => (
              <tr key={user.id} className="hover:bg-gray-800/30 transition-colors group">
                <td className="px-8 py-6">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/10 flex items-center justify-center border border-blue-500/20">
                      <Users className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-white font-bold">{user.name || "Unnamed User"}</p>
                      <p className="text-gray-500 text-xs font-mono">{user.hrmsId}</p>
                    </div>
                  </div>
                </td>
                <td className="px-8 py-6">
                  <button 
                    onClick={() => handleToggleRole(user)}
                    disabled={updatingId === user.id}
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all ${
                      user.role === "SUPERUSER" 
                        ? "bg-purple-600/10 text-purple-400 border-purple-500/30 hover:bg-purple-600/20" 
                        : "bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700"
                    }`}
                  >
                    {user.role === "SUPERUSER" ? <ShieldCheck className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                    {user.role}
                  </button>
                </td>
                <td className="px-8 py-6">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleToggleSeries(user, "*")}
                      disabled={updatingId === user.id}
                      className={`px-3 py-1 rounded-md text-xs font-bold border transition-all ${
                        user.allowedSeries === "*"
                          ? "bg-emerald-600/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-600/30"
                          : "bg-gray-800 text-gray-500 border-gray-700 hover:bg-gray-700 hover:text-gray-300"
                      }`}
                    >
                      ALL
                    </button>
                    {seriesOptions.map((series: string) => {
                      const isAllowed = user.allowedSeries === "*" || user.allowedSeries?.split(",").includes(series);
                      return (
                        <button
                          key={series}
                          onClick={() => handleToggleSeries(user, series)}
                          disabled={updatingId === user.id}
                          className={`px-2 py-1 rounded-md text-xs font-bold border transition-all ${
                            isAllowed 
                              ? "bg-blue-600/20 text-blue-400 border-blue-500/30 hover:bg-blue-600/30" 
                              : "bg-gray-800 text-gray-500 border-gray-700 hover:bg-gray-700 hover:text-gray-300"
                          }`}
                        >
                          {series}
                        </button>
                      );
                    })}
                    <input
                      type="text"
                      placeholder="+ New series"
                      disabled={updatingId === user.id}
                      className="bg-gray-800/50 border border-gray-700 text-gray-300 text-xs px-2 py-1 rounded-md w-24 outline-none focus:border-blue-500/50 transition-colors placeholder-gray-600"
                          onKeyDown={async (e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              const val = e.currentTarget.value.trim();
                              if (!val) return;
                              
                              // Check if it exists in seriesOptions (which are strings now)
                              if (!seriesOptions.includes(val)) {
                                await fetch("/api/series", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ name: val }),
                                });
                                await fetchSeries();
                              }
                              handleToggleSeries(user, val);
                              e.currentTarget.value = "";
                            }
                          }}
                    />
                  </div>
                </td>
                <td className="px-8 py-6 text-right">
                  {updatingId === user.id ? (
                    <Loader2 className="w-5 h-5 text-blue-500 animate-spin ml-auto" />
                  ) : (
                    <span className="text-gray-700 text-xs italic">Syncing...</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 bg-blue-900/10 border border-blue-600/20 rounded-2xl p-6 flex items-start gap-4">
        <ShieldAlert className="w-6 h-6 text-blue-400 mt-1 shrink-0" />
        <div>
          <h3 className="text-blue-400 font-bold mb-1">Security Policy</h3>
          <p className="text-gray-400 text-sm leading-relaxed">
            Users with restricted access will only be able to view and edit Bill of Materials (BOMs) that belong to their permitted series. 
            <strong> Superusers</strong> bypass all series restrictions and have full global access to the system.
          </p>
        </div>
      </div>
    </div>
  );
}
