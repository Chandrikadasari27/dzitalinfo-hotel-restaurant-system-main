import { useState, useEffect, useCallback, useMemo } from "react";
import { API_BASE } from "../api/config";
import { useAuth } from "../context/AuthContext";

const API_KEY = "dzital_key";
const API_PSWD = "Hibujji@123";
const PAGE_SIZE = 15;

function todayStr() {
  return new Date().toLocaleDateString("en-CA");
}

function toSeconds(time) {
  const [h = 0, m = 0, s = 0] = String(time || "").split(":").map(Number);
  return h * 3600 + m * 60 + s;
}

function formatSeconds(total) {
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

// One row per user per day
function groupByUserDay(rows) {
  const groups = new Map();
  const ordered = [...rows].sort((a, b) => Number(a.id) - Number(b.id)); // oldest first

  ordered.forEach((r) => {
    const key = `${r.created_date}|${r.user_name}`;
    if (!groups.has(key)) {
      groups.set(key, {
        ...r, // first login of the day
        id: key,
        loginCount: 0,
        logoutCount: 0,
        lastLogout: "",
        workedSec: 0,
        extraSec: 0,
        minusSec: 0,
        isActive: false,
        logout_request_msg: "",
      });
    }
    const g = groups.get(key);
    g.loginCount += 1;
    g.extraSec += toSeconds(r.extra_hours);
    g.minusSec += toSeconds(r.minus_hours);
    g.isActive = !r.logout_time; // status of the latest login

    if (r.logout_time) {
      const logoutDate = r.logout_date || r.created_date;
      const logoutAt = `${logoutDate} ${r.logout_time}`;
      g.logoutCount += 1;
      const diff =
        (new Date(`${logoutDate}T${r.logout_time}`) -
          new Date(`${r.created_date}T${r.created_time}`)) / 1000;
      if (diff > 0) g.workedSec += diff;
      if (logoutAt > g.lastLogout) {
        g.lastLogout = logoutAt;
        g.logout_request_msg = r.logout_request_msg || "";
      }
    }
  });

  return [...groups.values()].sort(
    (a, b) =>
      b.created_date.localeCompare(a.created_date) ||
      b.created_time.localeCompare(a.created_time)
  );
}

export default function LogDetailsReport() {
  const { clientCode } = useAuth();

  const [fromDate, setFromDate] = useState(todayStr());
  const [toDate, setToDate] = useState(todayStr());
  const [selectedUser, setSelectedUser] = useState("all");
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadUsers = async () => {
      try {
        const url = `${API_BASE}?key=${encodeURIComponent(API_KEY)}&pswd=${encodeURIComponent(
          API_PSWD
        )}&table=logins&transac=get${
          clientCode ? `&client_code=${encodeURIComponent(clientCode)}` : ""
        }`;
        const res = await fetch(url);
        const data = await res.json();
        const list = Array.isArray(data) ? data : data?.data || [];
        if (!cancelled) setUsers(list);
      } catch (err) {
        console.error("Failed to load users for log filter:", err);
      }
    };
    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [clientCode]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        key: API_KEY,
        pswd: API_PSWD,
        transac: "get_log_details",
        from_date: fromDate,
        to_date: toDate,
        user_name: selectedUser,
      });
      if (clientCode) params.set("client_code", clientCode);

      const res = await fetch(`${API_BASE}?${params.toString()}`);
      const json = await res.json();
      if (json?.status === "success" && Array.isArray(json.data)) {
        setRows(json.data);
        setPage(1);
      } else {
        setRows([]);
        setError(json?.message || "No log records found.");
      }
    } catch (err) {
      console.error("Failed to fetch log details:", err);
      setError("Failed to load log details.");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, selectedUser, clientCode]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filteredRows = useMemo(() => {
    const grouped = groupByUserDay(rows);
    const q = search.trim().toLowerCase();
    if (!q) return grouped;
    return grouped.filter((r) =>
      [r.user_name, r.login_place, r.logout_request_msg, r.latitude, r.longitude, r.created_date]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [rows, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const activeCount = filteredRows.filter((r) => r.isActive).length;

  const handleExportCsv = () => {
    const headers = [
      "S.No", "User", "Type", "Place", "Date", "First Login", "Last Logout",
      "Login Count", "Logout Count", "Total Duration", "Extra Hours", "Minus Hours",
      "Status", "Location", "Logout Note",
    ];
    const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escape).join(","),
      ...filteredRows.map((r, idx) =>
        [
          idx + 1,
          r.user_name,
          r.login_type,
          r.login_place || "Web",
          r.created_date,
          r.created_time,
          r.lastLogout,
          r.loginCount,
          r.logoutCount,
          formatSeconds(r.workedSec),
          formatSeconds(r.extraSec),
          formatSeconds(r.minusSec),
          r.isActive ? "Active" : "Logged out",
          r.latitude && r.longitude ? `${r.latitude}, ${r.longitude}` : "",
          r.logout_request_msg,
        ]
          .map(escape)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `log-details-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="px-6 py-5 max-w-[1400px] mx-auto text-slate-900">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span className="text-slate-700 text-lg leading-none">📋</span>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Log Details Report
          </h1>
        </div>
        <div className="text-xs text-slate-500">
          Records: <strong className="text-slate-700">{filteredRows.length}</strong> · Active:{" "}
          <strong className="text-emerald-700">{activeCount}</strong>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-md px-3 py-2.5 mb-4 flex flex-wrap items-center gap-2 shadow-2xs">
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="From Date"
          className="h-9 px-2.5 border border-slate-300 rounded text-sm text-slate-800 bg-white"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="To Date"
          className="h-9 px-2.5 border border-slate-300 rounded text-sm text-slate-800 bg-white"
        />
        <select
          value={selectedUser}
          onChange={(e) => setSelectedUser(e.target.value)}
          aria-label="User"
          className="h-9 px-2.5 border border-slate-300 rounded text-sm text-slate-800 bg-white min-w-[150px]"
        >
          <option value="all">All Users</option>
          {users.map((u) => (
            <option key={u.id ?? u.login_name} value={u.login_name}>
              {u.login_name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={fetchLogs}
          className="h-9 px-3.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
        >
          {loading ? "Fetching..." : "Fetch Data"}
        </button>

        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search user, place, note..."
          className="h-9 px-3 border border-slate-300 rounded text-sm text-slate-800 bg-white min-w-[180px]"
        />

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="h-9 px-3 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
          >
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3 rounded bg-slate-700 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
          >
            Print
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-3 px-3 py-2 rounded border border-amber-200 bg-amber-50 text-amber-800 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-slate-100/90 text-slate-800 font-semibold border-b border-slate-200">
              <th className="px-3 py-2.5 whitespace-nowrap">S.No</th>
              <th className="px-3 py-2.5 whitespace-nowrap">User</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Type</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Place</th>
              <th className="px-3 py-2.5 whitespace-nowrap">First Login</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Last Logout</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Logins</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Logouts</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Total Duration</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Extra / Minus</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Location</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Remark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {pagedRows.length === 0 && !loading ? (
              <tr>
                <td colSpan={12} className="px-4 py-6 text-center text-slate-500">
                  No login records for the selected filters.
                </td>
              </tr>
            ) : (
              pagedRows.map((r, idx) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 text-slate-600">
                    {(safePage - 1) * PAGE_SIZE + idx + 1}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-900">{r.user_name}</td>
                  <td className="px-3 py-2 text-slate-700">{r.login_type}</td>
                  <td className="px-3 py-2 text-slate-700">{r.login_place || "Web"}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                    {r.created_date} {r.created_time}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                    {r.lastLogout || "-"}
                    {r.isActive && (
                      <span className="ml-2 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-medium">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center font-semibold text-slate-800">{r.loginCount}</td>
                  <td className="px-3 py-2 text-center font-semibold text-slate-800">{r.logoutCount}</td>
                  <td className="px-3 py-2 font-mono text-xs text-slate-800">
                    {formatSeconds(r.workedSec)}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-slate-600">
                    +{formatSeconds(r.extraSec)} / -{formatSeconds(r.minusSec)}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {r.latitude && r.longitude ? `${r.latitude}, ${r.longitude}` : "-"}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{r.logout_request_msg || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-3 text-sm text-slate-600">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="px-3 py-1.5 rounded bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-slate-800 cursor-pointer"
        >
          Previous
        </button>
        <span>
          Page {filteredRows.length === 0 ? 0 : safePage} of{" "}
          {filteredRows.length === 0 ? 0 : totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages || filteredRows.length === 0}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="px-3 py-1.5 rounded bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-slate-800 cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
}
