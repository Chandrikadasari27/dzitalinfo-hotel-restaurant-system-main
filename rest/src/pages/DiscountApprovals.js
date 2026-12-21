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
  const { branch, username, loginType: rawLoginType } = useAuth();
  const loginType = Number(rawLoginType || 0);
  // ✅ Super Admin only (login_type === 1)
  const isSuperAdmin = loginType === 1;

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [updating, setUpdating] = useState(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // ✅ Multi-select / bulk delete state (Super Admin only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkDeleteModal, setBulkDeleteModal] = useState({ open: false, mode: null }); // mode: "selected" | "all"
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState({ running: false, done: 0, total: 0 });

  const fetchRecords = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_approvals&branch=${branch}`,
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setRecords(data);
        // ✅ drop any selected ids that no longer exist after a refetch
        setSelectedIds((prev) => {
          const validIds = new Set(data.map((r) => r.id));
          const next = new Set();
          prev.forEach((id) => {
            if (validIds.has(id)) next.add(id);
          });
          return next;
        });
      }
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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-300">
          <CheckCircle size={11} /> Approved
        </span>
      );
    if (status === "Rejected")
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-300">
          <XCircle size={11} /> Rejected
        </span>
      );
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-yellow-100 text-yellow-700 border border-yellow-300">
        <Clock size={11} /> Pending
      </span>
    );
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // "Select all" applies to the currently filtered/visible rows
  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(new Set(filtered.map((r) => r.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  // ✅ Bulk delete handler — used for both "Delete Selected" and "Delete All"
  // Uses the generic transac=delete&table=discount_approvals&id=X pattern,
  // looped per record (no bulk endpoint on the backend).
  const handleBulkDelete = async () => {
    const ids =
      bulkDeleteModal.mode === "all"
        ? records.map((r) => r.id)
        : Array.from(selectedIds);

    if (!ids.length) {
      setBulkDeleteModal({ open: false, mode: null });
      return;
    }

    setBulkDeleteProgress({ running: true, done: 0, total: ids.length });
    const failed = [];

    for (let i = 0; i < ids.length; i++) {
      const payload = {
        key: "dzital_key",
        pswd: "Hibujji@123",
        table: "discount_approvals",
        id: ids[i],
        transac: "delete",
      };

      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=discount_approvals&transac=delete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
        const result = await response.json();
        if (result.status !== "deleted") failed.push(ids[i]);
      } catch (error) {
        failed.push(ids[i]);
      }

      setBulkDeleteProgress({ running: true, done: i + 1, total: ids.length });
    }

    setBulkDeleteProgress({ running: false, done: 0, total: 0 });
    setBulkDeleteModal({ open: false, mode: null });
    setSelectedIds(new Set());
    await fetchRecords();

    if (failed.length) {
      alert(`${failed.length} record(s) failed to delete (id: ${failed.join(", ")}).`);
    }
  };

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 text-gray-800 p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">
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
                colorClass: "text-blue-700 border-blue-400 bg-blue-50",
              },
              {
                key: "Pending",
                label: "Pending",
                colorClass:
                  "text-yellow-700 border-yellow-400 bg-yellow-50",
              },
              {
                key: "Approved",
                label: "Approved",
                colorClass:
                  "text-emerald-700 border-emerald-400 bg-emerald-50",
              },
              {
                key: "Rejected",
                label: "Rejected",
                colorClass: "text-red-700 border-red-400 bg-red-50",
              },
            ].map(({ key, label, colorClass }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`p-4 rounded-xl border text-left transition-all ${
                  filter === key
                    ? colorClass
                    : "bg-white border-gray-200 hover:border-blue-400 shadow-sm"
                }`}
              >
                <div className="text-xs text-gray-400">{label}</div>
                <div
                  className={`text-2xl font-bold mt-1 ${filter === key ? "" : "text-gray-800"}`}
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
className="w-full bg-white border border-gray-300 text-gray-800 pl-9 pr-4 py-2 rounded-lg text-sm focus:outline-none focus:border-blue-500"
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
className="bg-white border border-gray-300 text-gray-800 pl-9 pr-3 py-2 rounded-lg text-sm focus:outline-none focus:border-blue-500 w-full md:w-auto"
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
className="flex items-center gap-1 bg-red-50 hover:bg-red-100 border border-red-300 text-red-600 px-3 py-2 rounded-lg text-sm transition whitespace-nowrap"
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>

          {/* ✅ Bulk-action bar — Super Admin only */}
          {isSuperAdmin && (
            <div className="flex items-center gap-2 mb-4">
              <div className="flex items-center gap-2 bg-white border border-gray-300 rounded-lg px-3 py-2">
                <span className="text-sm font-semibold text-gray-700">
                  {selectedIds.size} selected
                </span>
                <button
                  onClick={() => setBulkDeleteModal({ open: true, mode: "selected" })}
                  disabled={selectedIds.size === 0}
                  className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Delete Selected
                </button>
                <button
                  onClick={() => setBulkDeleteModal({ open: true, mode: "all" })}
                  disabled={records.length === 0}
                  className="px-3 py-1.5 bg-red-800 text-white text-sm rounded hover:bg-red-900 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Delete All
                </button>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="bg-white border border-gray-200 shadow rounded-xl overflow-hidden">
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
                    <tr className="bg-gray-200 text-gray-700 text-xs uppercase tracking-wide">
                      {isSuperAdmin && (
                        <th className="px-4 py-3 text-left w-8">
                          <input
                            type="checkbox"
                            className="w-4 h-4 cursor-pointer"
                            checked={
                              filtered.length > 0 &&
                              filtered.every((r) => selectedIds.has(r.id))
                            }
                            onChange={(e) => toggleSelectAll(e.target.checked)}
                            title="Select all (filtered)"
                          />
                        </th>
                      )}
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
                          className={`border-t border-gray-200 transition-colors ${
                            isSuperAdmin && selectedIds.has(r.id)
                              ? "bg-red-50 hover:bg-red-100"
                              : r.approval_status === "Pending"
                                ? "bg-yellow-50 hover:bg-yellow-100"
                                : "hover:bg-gray-100"
                          }`}
                        >
                          {isSuperAdmin && (
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                className="w-4 h-4 cursor-pointer"
                                checked={selectedIds.has(r.id)}
                                onChange={() => toggleSelectOne(r.id)}
                              />
                            </td>
                          )}
                          <td className="px-4 py-3 text-gray-500">{r.id}</td>
                          <td className="px-4 py-3 font-semibold text-gray-900">
                            {r.table_name || "—"}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-700">
                            ₹{Number(r.subtotal).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right text-orange-600 font-bold">
                            {r.discount_percent}%
                          </td>
                          <td className="px-4 py-3 text-right text-red-600">
                            ₹{Number(r.discount_amount).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-600 font-semibold">
                            ₹{Number(r.net_pay).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-gray-700 text-xs">
                            {r.approved_by || "—"}
                          </td>
                          <td className="px-4 py-3">
                            {statusBadge(r.approval_status)}
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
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

        {/* ✅ Bulk Delete Modal (Delete Selected / Delete All) — Super Admin only */}
        {bulkDeleteModal.open && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-white bg-opacity-95 p-6 rounded shadow-md w-96 text-black">
              <h2 className="text-xl font-bold mb-4">
                {bulkDeleteModal.mode === "all"
                  ? "Delete All Discount Approval Records"
                  : "Delete Selected Discount Approval Records"}
              </h2>
              <p>
                {bulkDeleteModal.mode === "all"
                  ? `This will permanently delete all ${records.length} record(s). This cannot be undone.`
                  : `This will permanently delete ${selectedIds.size} selected record(s). This cannot be undone.`}
              </p>

              {bulkDeleteProgress.running && (
                <p className="text-sm text-gray-600 mt-3">
                  Deleting {bulkDeleteProgress.done} / {bulkDeleteProgress.total}...
                </p>
              )}

              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => setBulkDeleteModal({ open: false, mode: null })}
                  disabled={bulkDeleteProgress.running}
                  className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkDeleteProgress.running}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                >
                  {bulkDeleteProgress.running ? "Deleting..." : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default DiscountApprovals;