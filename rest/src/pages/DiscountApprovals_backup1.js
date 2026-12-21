import { useState, useEffect } from "react";
import { API_BASE } from "../api/config";
import { useAuth } from "../context/AuthContext";
import Layout from "../components/Layout";
import {
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  CalendarDays,
  X,
} from "lucide-react";

function DiscountApprovals() {
  const { branch, username } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [updating, setUpdating] = useState(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const fetchRecords = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_approvals&branch=${branch}`,
      );
      const data = await res.json();
      if (Array.isArray(data)) setRecords(data);
    } catch (e) {
      console.error(e);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    fetchRecords();
  }, [branch]);

  // 🔄 Auto-refresh every 5 seconds — new Pending requests appear instantly
  useEffect(() => {
    const interval = setInterval(() => fetchRecords(true), 5000);
    return () => clearInterval(interval);
  }, [branch]);

  // Generate random 4-digit PIN, save to DB
  const handleApprove = async (id) => {
    setUpdating(id);
    try {
      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=discount_update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id,
            approval: "Approved",
            updated_by: username,
          }),
        },
      );
      setRecords((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, approval_status: "Approved" } : r,
        ),
      );
    } catch (e) {
      console.error(e);
    }
    setUpdating(null);
  };

  const handleReject = async (id) => {
    setUpdating(id);
    try {
      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=discount_update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id,
            approval: "Rejected",
            updated_by: username,
          }),
        },
      );
      setRecords((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, approval_status: "Rejected" } : r,
        ),
      );
    } catch (e) {
      console.error(e);
    }
    setUpdating(null);
  };

  const filtered = records.filter((r) => {
    const matchStatus = filter === "all" || r.approval_status === filter;
    const matchSearch =
      !search ||
      r.table_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.approved_by?.toLowerCase().includes(search.toLowerCase()) ||
      String(r.discount_percent).includes(search);
    const recordDate = r.created_at ? r.created_at.split(" ")[0] : "";
    const matchFrom = !fromDate || recordDate >= fromDate;
    const matchTo = !toDate || recordDate <= toDate;
    return matchStatus && matchSearch && matchFrom && matchTo;
  });

  const counts = {
    all: records.length,
    Pending: records.filter((r) => r.approval_status === "Pending").length,
    Approved: records.filter((r) => r.approval_status === "Approved").length,
    Rejected: records.filter((r) => r.approval_status === "Rejected").length,
  };

  const statusBadge = (status) => {
    if (status === "Approved")
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-900/60 text-emerald-400 border border-emerald-700">
          <CheckCircle size={11} /> Approved
        </span>
      );
    if (status === "Rejected")
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-900/60 text-red-400 border border-red-700">
          <XCircle size={11} /> Rejected
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-yellow-900/60 text-yellow-400 border border-yellow-700">
        <Clock size={11} /> Pending
      </span>
    );
  };

  return (
    <Layout>
      <div className="min-h-screen bg-black text-white p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-blue-300">
                Discount Approvals
              </h1>
              <p className="text-sm text-gray-400 mt-0.5">
                Generate PIN to approve cashier discount requests
              </p>
            </div>
            <button
              onClick={fetchRecords}
              className="flex items-center gap-2 bg-blue-800 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {[
              {
                key: "all",
                label: "Total",
                colorClass: "text-blue-300 border-blue-600 bg-blue-900/40",
              },
              {
                key: "Pending",
                label: "Pending",
                colorClass:
                  "text-yellow-300 border-yellow-700 bg-yellow-900/20",
              },
              {
                key: "Approved",
                label: "Approved",
                colorClass:
                  "text-emerald-300 border-emerald-700 bg-emerald-900/20",
              },
              {
                key: "Rejected",
                label: "Rejected",
                colorClass: "text-red-300 border-red-700 bg-red-900/20",
              },
            ].map(({ key, label, colorClass }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`p-4 rounded-xl border text-left transition-all ${
                  filter === key
                    ? colorClass
                    : "bg-blue-950/40 border-blue-800 hover:border-blue-600"
                }`}
              >
                <div className="text-xs text-gray-400">{label}</div>
                <div
                  className={`text-2xl font-bold mt-1 ${filter === key ? "" : "text-white"}`}
                >
                  {counts[key]}
                </div>
              </button>
            ))}
          </div>

          {/* Search + Date Filter */}
          <div className="flex flex-col md:flex-row gap-2 mb-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search by table, staff or disc %..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-blue-950 border border-blue-700 text-white pl-9 pr-4 py-2 rounded-lg text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
            {/* From Date */}
            <div className="relative">
              <CalendarDays
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-blue-950 border border-blue-700 text-white pl-9 pr-3 py-2 rounded-lg text-sm focus:outline-none focus:border-blue-500 w-full md:w-auto"
              />
            </div>
            {/* To Date */}
            <div className="relative">
              <CalendarDays
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-blue-950 border border-blue-700 text-white pl-9 pr-3 py-2 rounded-lg text-sm focus:outline-none focus:border-blue-500 w-full md:w-auto"
              />
            </div>
            {/* Clear filters */}
            {(search || fromDate || toDate) && (
              <button
                onClick={() => {
                  setSearch("");
                  setFromDate("");
                  setToDate("");
                }}
                className="flex items-center gap-1 bg-red-900/50 hover:bg-red-800 border border-red-700 text-red-300 px-3 py-2 rounded-lg text-sm transition whitespace-nowrap"
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>

          {/* Table */}
          <div className="bg-blue-950/40 border border-blue-800 rounded-xl overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-16 text-gray-400">
                <RefreshCw size={20} className="animate-spin mr-2" /> Loading...
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                No records found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-blue-900/60 text-blue-300 text-xs uppercase tracking-wide">
                      <th className="px-4 py-3 text-left">#</th>
                      <th className="px-4 py-3 text-left">Table</th>
                      <th className="px-4 py-3 text-right">Subtotal</th>
                      <th className="px-4 py-3 text-right">Disc %</th>
                      <th className="px-4 py-3 text-right">Disc Amt</th>
                      <th className="px-4 py-3 text-right">Net Pay</th>
                      <th className="px-4 py-3 text-left">Staff</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3 text-left">Time</th>
                      <th className="px-4 py-3 text-center">Action / PIN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => {
                      return (
                        <tr
                          key={r.id}
                          className={`border-t border-blue-800/50 transition-colors ${
                            r.approval_status === "Pending"
                              ? "bg-yellow-950/20 hover:bg-yellow-950/30"
                              : "hover:bg-blue-900/20"
                          }`}
                        >
                          <td className="px-4 py-3 text-gray-500">{r.id}</td>
                          <td className="px-4 py-3 font-semibold text-white">
                            {r.table_name || "—"}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-300">
                            ₹{Number(r.subtotal).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right text-orange-400 font-bold">
                            {r.discount_percent}%
                          </td>
                          <td className="px-4 py-3 text-right text-red-400">
                            ₹{Number(r.discount_amount).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-400 font-semibold">
                            ₹{Number(r.net_pay).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-gray-300 text-xs">
                            {r.approved_by || "—"}
                          </td>
                          <td className="px-4 py-3">
                            {statusBadge(r.approval_status)}
                          </td>
                          <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                            {r.created_at
                              ? new Date(r.created_at).toLocaleString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "—"}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {r.approval_status === "Pending" ? (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => handleApprove(r.id)}
                                  disabled={updating === r.id}
                                  className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 transition"
                                >
                                  <CheckCircle size={12} />
                                  {updating === r.id ? "..." : "Approve"}
                                </button>
                                <button
                                  onClick={() => handleReject(r.id)}
                                  disabled={updating === r.id}
                                  className="bg-red-800 hover:bg-red-700 disabled:opacity-50 text-white px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 transition"
                                >
                                  <XCircle size={12} /> Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-gray-600 text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default DiscountApprovals;
