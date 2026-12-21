import { useEffect, useState } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { useAuth } from "../context/AuthContext";
import { Database, Download, FileCode2, Trash2, AlertTriangle } from "lucide-react";

function Company() {
  const [formData, setFormData] = useState({
    company_name: "",
    mobile: "",
    gstin: "",
    address: "",
    city: "",
    state: "",
    country: "",
    terms_and_conditions: "",
    date_of_purchase: "",
    date_of_renewal: "",
    project_amount: "",
    renewal_amount: "",
	biometric_enabled: "No",
    biometric_type: "",
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const { loginType: rawLoginType, clientCode } = useAuth();
  const loginType = Number(rawLoginType || 0);
  const isSuperAdmin = loginType === 1;

  // ✅ Database backup / empty config — Super Admin only
  // KOT  -> single dedicated table `kot` (no mixing with other row types).
  // Sales -> TWO linked tables: `transactions_list` (invoice header) and
  //          `store_details` (line items), both filtered to master_data === "sales"
  //          (these tables also hold ingredient-issue rows we must never touch).
  const DB_TABLES = [
    {
      key: "kot",
      label: "KOT",
      // NOTE: the backend's plain `table=kot&transac=get` route filters by
      // table_name and returns literally nothing (not even "[]") when that's
      // empty — which it always is here since we don't pass one. Instead we
      // pull KOT rows via `get_date_wise_kots_by_admin`, which returns all
      // rows in a date range and doesn't hit that bug. Using a very wide
      // range effectively fetches every KOT row ever created.
      sources: [{ apiTable: "kot", filter: null, useKotDateRangeWorkaround: true }],
    },
    {
      key: "sales",
      label: "Sales",
      sources: [
        { apiTable: "transactions_list", filter: (r) => r.master_data === "sales" },
        { apiTable: "store_details", filter: (r) => r.master_data === "sales" },
      ],
    },
  ];

  const [dbLoading, setDbLoading] = useState({}); // e.g. { "kot-excel": true, "sales-sql": true }
  // Per-card inline status, so failures are visible even if alert() is blocked
  // (common inside webviews / embedded browsers).
  const [dbStatus, setDbStatus] = useState({}); // { [entryKey]: { type: "error"|"success", text } }

  const [emptyModal, setEmptyModal] = useState({ open: false, key: null, label: "" });
  // Two-step confirmation lives inside the modal instead of window.confirm(),
  // which some in-app browsers silently swallow.
  const [emptyStage, setEmptyStage] = useState("type"); // "type" -> "reconfirm" -> running
  const [emptyProgress, setEmptyProgress] = useState({ running: false, done: 0, total: 0 });
  const [confirmText, setConfirmText] = useState("");

  const TECH_MOBILE = "8121424852"; // same number as TECH_OTP_MOBILE in api.php

  const [otpValue, setOtpValue] = useState("");       // the 6 digits typed in the popup
  const [otpError, setOtpError] = useState("");       // error text shown in the popup
  const [otpBusy, setOtpBusy] = useState(false);      // true while sending or verifying
  const [otpCooldown, setOtpCooldown] = useState(0);  // resend countdown (seconds)
  const [emptyToken, setEmptyToken] = useState("");   // token returned after the OTP is verified

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  // Fetch company data
  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company`
        );
        const data = await response.json();

        if (data.status === "ok" && data.data.length > 0) {
          setFormData({
            company_name: data.data[0].company_name || "",
            mobile: data.data[0].proprietor_mobile || "",
            gstin: data.data[0].gstin_number || "",
            address: data.data[0].address || "",
            city: data.data[0].city || "",
            state: data.data[0].state || "",
            country: data.data[0].country || "",
            terms_and_conditions: data.data[0].terms_and_conditions || "",
            date_of_purchase:
              data.data[0].date_of_purchase && !String(data.data[0].date_of_purchase).startsWith("0000")
                ? data.data[0].date_of_purchase : "",
            date_of_renewal:
              data.data[0].date_of_renewal && !String(data.data[0].date_of_renewal).startsWith("0000")
                ? data.data[0].date_of_renewal : "",
            project_amount: data.data[0].project_amount || "",
            renewal_amount: data.data[0].renewal_amount || "",
			biometric_enabled: data.data[0].biometric_enabled || "No",
            biometric_type: data.data[0].biometric_type || "",
          });
        } else {
          setMessage("No company data found ❌");
        }
      } catch (error) {
        console.error("Error fetching company:", error);
        setMessage("Error loading data ❌");
      } finally {
        setLoading(false);
      }
    };

    fetchCompany();
  }, []);

  // Handle form field changes
  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // Update company data
  const handleSubmit = async (e) => {
    e.preventDefault();
	    if (formData.biometric_enabled === "Yes" && !formData.biometric_type) {
      setMessage("❌ Thumb or Face Recognition select cheyyandi.");
      return;
    }
    setMessage("Updating...");

    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update_company`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(
            isSuperAdmin
              ? formData
              : (({ date_of_purchase, date_of_renewal, project_amount, renewal_amount, ...rest }) => rest)(formData)
          ),
        }
      );

      const result = await response.json();
      if (result?.status === "ok") {
        setMessage("✅ Company updated successfully!");
      } else {
        setMessage("❌ Update failed. Please try again.");
      }
    } catch (error) {
      console.error("Update error:", error);
      setMessage("❌ Something went wrong.");
    }
  };

  // =========================================================
  // ✅ DB helpers
  // =========================================================

  // Robust fetch: reads raw text first so a non-JSON backend response
  // (PHP warning printed before JSON, HTML error page, etc.) is surfaced
  // clearly instead of throwing an opaque "Failed to backup" alert.
  const fetchRawUrl = async (url, labelForErrors) => {
    let res;
    try {
      res = await fetch(url);
    } catch (networkErr) {
      // fetch() itself throws (not res.ok) when the request never reaches the
      // server: wrong API_BASE, CORS block, mixed-content (http API on an
      // https page), or the server being unreachable. This is the #1 cause
      // of "Failed to backup X" with no useful detail.
      console.error(`Network error calling ${url}:`, networkErr);
      throw new Error(
        `Could not reach the server for "${labelForErrors}" (${networkErr.message}). ` +
          `Check API_BASE ("${API_BASE}"), CORS, and that the backend is running.`,
      );
    }

    const text = await res.text();

    if (!res.ok) {
      console.error(`HTTP ${res.status} for "${labelForErrors}". Full raw response:`, text);
      throw new Error(`HTTP ${res.status} for "${labelForErrors}": ${text.slice(0, 500)}`);
    }

    // Backend prints NOTHING (zero bytes) instead of "[]" when a query
    // matches no rows. Treat an empty body as an empty result set rather
    // than an error, so a genuinely-empty table doesn't look like a failure.
    if (text.trim() === "") return [];

    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      // Log the FULL raw response to console (not truncated) — this is almost
      // always a PHP warning/notice printed before the JSON payload, or an
      // HTML error page. Open devtools console to see the whole thing.
      console.error(`Backend did not return valid JSON for "${labelForErrors}". Full raw response:`, text);
      throw new Error(
        `Backend did not return valid JSON for "${labelForErrors}". Raw response starts with: ${text.slice(0, 500)}`,
      );
    }

    // Handle whichever shape the backend uses
    if (Array.isArray(json)) return json;
    if (Array.isArray(json.data)) return json.data;
    if (Array.isArray(json.result)) return json.result;
    if (Array.isArray(json.records)) return json.records;

    throw new Error(
      `Unexpected response shape for "${labelForErrors}": ${JSON.stringify(json).slice(0, 300)}`,
    );
  };

  // Standard "get everything from this table" call.
  const fetchRaw = (apiTable) =>
    fetchRawUrl(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=${apiTable}&transac=get`,
      apiTable,
    );

  // Workaround for the `kot` backend bug: pull every KOT row via the
  // date-range endpoint instead of the plain table=kot route.
  const fetchAllKotRows = () =>
    fetchRawUrl(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_date_wise_kots_by_admin` +
        `&from_date=2000-01-01&to_date=2099-12-31&group_name=all&course_name=all`,
      "kot (all rows)",
    );

  // Fetch + filter rows for one source
  const fetchSourceRows = async (source) => {
    const rows = source.useKotDateRangeWorkaround
      ? await fetchAllKotRows()
      : await fetchRaw(source.apiTable);
    return source.filter ? rows.filter(source.filter) : rows;
  };

  // Fetch rows for every source in an entry → { tableName: rows[] }
  const fetchEntryData = async (entry) => {
    const out = {};
    for (const source of entry.sources) {
      out[source.apiTable] = await fetchSourceRows(source);
    }
    return out;
  };

  // Escape a single value for SQL INSERT statements
  const sqlValue = (v) => {
    if (v === null || v === undefined) return "NULL";
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    return `'${String(v).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  };

  // Build INSERT INTO statements for one table's rows
  const buildSQLForTable = (tableName, rows) => {
    if (!rows.length) return `-- No rows in ${tableName}\n`;
    const columns = Object.keys(rows[0]);
    const lines = rows.map((row) => {
      const values = columns.map((c) => sqlValue(row[c])).join(", ");
      return `INSERT INTO \`${tableName}\` (${columns.map((c) => `\`${c}\``).join(", ")}) VALUES (${values});`;
    });
    return `-- Table: ${tableName} (${rows.length} rows)\n` + lines.join("\n") + "\n";
  };

  const setBtnLoading = (key, val) =>
    setDbLoading((prev) => ({ ...prev, [key]: val }));

  const setStatus = (entryKey, type, text) =>
    setDbStatus((prev) => ({ ...prev, [entryKey]: { type, text } }));

  const clearStatus = (entryKey) =>
    setDbStatus((prev) => {
      const next = { ...prev };
      delete next[entryKey];
      return next;
    });

  // ✅ Excel backup — one sheet per source table
  const handleBackupExcel = async (entry) => {
    const loadingKey = `${entry.key}-excel`;
    setBtnLoading(loadingKey, true);
    clearStatus(entry.key);
    try {
      const dataByTable = await fetchEntryData(entry);
      const totalRows = Object.values(dataByTable).reduce((n, r) => n + r.length, 0);

      if (!totalRows) {
        setStatus(entry.key, "error", `No records found for ${entry.label}.`);
        return;
      }

      const wb = XLSX.utils.book_new();
      Object.entries(dataByTable).forEach(([tableName, rows]) => {
        const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]);
        XLSX.utils.book_append_sheet(wb, ws, tableName.slice(0, 31)); // Excel sheet name limit
      });

      const dateStr = new Date().toISOString().split("T")[0];
      XLSX.writeFile(wb, `${entry.key}_backup_${dateStr}.xlsx`);
      setStatus(entry.key, "success", `Excel backup downloaded (${totalRows} rows).`);
    } catch (err) {
      console.error(`Excel backup error (${entry.key}):`, err);
      setStatus(entry.key, "error", `Excel backup failed: ${err.message}`);
    } finally {
      setBtnLoading(loadingKey, false);
    }
  };

  // ✅ SQL backup — one .sql file with INSERT statements for every source table
  const handleBackupSQL = async (entry) => {
    const loadingKey = `${entry.key}-sql`;
    setBtnLoading(loadingKey, true);
    clearStatus(entry.key);
    try {
      const dataByTable = await fetchEntryData(entry);
      const totalRows = Object.values(dataByTable).reduce((n, r) => n + r.length, 0);

      if (!totalRows) {
        setStatus(entry.key, "error", `No records found for ${entry.label}.`);
        return;
      }

      const dateStr = new Date().toISOString().split("T")[0];
      let sql = `-- ${entry.label} backup — ${dateStr}\n-- Generated from ${entry.sources.map((s) => s.apiTable).join(", ")}\n\n`;
      Object.entries(dataByTable).forEach(([tableName, rows]) => {
        sql += buildSQLForTable(tableName, rows) + "\n";
      });

      const blob = new Blob([sql], { type: "application/sql;charset=utf-8;" });
      saveAs(blob, `${entry.key}_backup_${dateStr}.sql`);
      setStatus(entry.key, "success", `SQL backup downloaded (${totalRows} rows).`);
    } catch (err) {
      console.error(`SQL backup error (${entry.key}):`, err);
      setStatus(entry.key, "error", `SQL backup failed: ${err.message}`);
    } finally {
      setBtnLoading(loadingKey, false);
    }
  };

  // ✅ Open the "Empty Table" confirmation modal
  const openEmptyModal = (entry) => {
    setConfirmText("");
    setOtpValue("");
    setOtpError("");
    setEmptyToken("");
    setEmptyStage("type");
    setEmptyModal({ open: true, key: entry.key, label: entry.label });
  };

 const closeEmptyModal = () => {
  setEmptyModal({ open: false, key: null, label: "" });
  setEmptyStage("type");
  setConfirmText("");
  setOtpValue("");
  setOtpError("");
  setEmptyToken("");
  setOtpCooldown(0);
};

const requestOtp = async (key) => {
  setOtpBusy(true);
  setOtpError("");
  try {
    const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=send_otp` +
      `&mobile=${TECH_MOBILE}&client_code=${encodeURIComponent(clientCode)}&purpose=${key}`,
    );
    const data = await res.json();
    if (data.status === "sent") setOtpCooldown(30);
    else setOtpError(data.message || "Could not send OTP.");
  } catch (err) {
    setOtpError("Could not reach the server to send OTP.");
  } finally {
    setOtpBusy(false);
  }
};


  // Step 1 -> Step 2: the typed label was correct, now show the final
  // in-modal warning panel (replaces window.confirm, which some in-app
  // browsers block or auto-dismiss).
const handleTypeConfirm = () => {
  if (confirmText.trim().toUpperCase() !== emptyModal.label.toUpperCase()) {
    setOtpError(`Type "${emptyModal.label}" exactly to confirm.`);
    return;
  }
  setOtpError("");
  setOtpValue("");
  setEmptyStage("otp");
  requestOtp(emptyModal.key);
};

const handleVerifyOtp = async () => {
  if (!/^\d{6}$/.test(otpValue)) {
    setOtpError("Enter the 6-digit OTP.");
    return;
  }
  setOtpBusy(true);
  setOtpError("");
  try {
    const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=verify_otp` +
      `&mobile=${TECH_MOBILE}&client_code=${encodeURIComponent(clientCode)}&purpose=${emptyModal.key}&otp=${otpValue}`,
    );
    const data = await res.json();
    if (data.status === "verified" && data.token) {
      setEmptyToken(data.token);
      setEmptyStage("reconfirm");
    } else {
      setOtpError(data.message || "Incorrect OTP.");
    }
  } catch (err) {
    setOtpError("Could not verify OTP. Try again.");
  } finally {
    setOtpBusy(false);
  }
};

  // ✅ Empty an entry — deletes filtered rows from every source table it owns.
  // No bulk/truncate endpoint available, so this loops single-deletes per row
  // (same pattern used across the masters pages).
  const handleEmptyTable = async () => {
    const entry = DB_TABLES.find((t) => t.key === emptyModal.key);
    if (!entry) return;

    setEmptyProgress({ running: true, done: 0, total: 0 });
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=empty_data&client_code=${encodeURIComponent(clientCode)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ table: entry.key, token: emptyToken }),
        },
      );
      const data = await res.json();
      const label = emptyModal.label;
      closeEmptyModal();

      if (data.status === "ok") {
        setStatus(entry.key, "success", `${label} emptied successfully (${data.deleted} rows deleted).`);
      } else {
        setStatus(entry.key, "error", data.message || `Failed to empty ${label}.`);
      }
    } catch (err) {
      console.error("Empty table error:", err);
      setStatus(entry.key, "error", `Failed to empty ${emptyModal.label}: ${err.message}`);
    } finally {
      setEmptyProgress({ running: false, done: 0, total: 0 });
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="p-6 text-center text-lg">Loading company data...</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-white-800 mb-6">
          Company Info
        </h1>

        <form
          onSubmit={handleSubmit}
          className="bg-white shadow-lg rounded-2xl p-6 space-y-4"
        >
          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              Company Name
            </label>
            <input
              type="text"
              name="company_name"
              value={formData.company_name}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
              required
            />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              Mobile
            </label>
            <input
              type="text"
              name="mobile"
              value={formData.mobile}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
              required
            />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              GSTIN
            </label>
            <input
              type="text"
              name="gstin"
              value={formData.gstin}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              Address
            </label>
            <textarea
              name="address"
              value={formData.address}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
              rows="3"
            ></textarea>
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              City
            </label>
            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              State
            </label>
            <input
              type="text"
              name="state"
              value={formData.state}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
            />
          </div>

                   <div>
            <label className="block text-gray-700 font-semibold mb-1">
              Country
            </label>
            <input
              type="text"
              name="country"
              value={formData.country}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
            />
          </div>

         
                    {isSuperAdmin && (
            <div className="border border-orange-200 bg-orange-50 rounded-xl p-4 space-y-4">
              <h3 className="font-bold text-orange-700">Subscription / Renewal Details</h3>

              <div>
                <label className="block text-gray-700 font-semibold mb-1">Purchase Date</label>
                <input
                  type="date"
                  name="date_of_purchase"
                  value={formData.date_of_purchase}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2 text-black"
                />
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-1">Renewal Date</label>
                <input
                  type="date"
                  name="date_of_renewal"
                  value={formData.date_of_renewal}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2 text-black"
                />
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-1">Project Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="project_amount"
                  value={formData.project_amount}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2 text-black"
                />
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-1">Renewal Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="renewal_amount"
                  value={formData.renewal_amount}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2 text-black"
                />
              </div>
            </div>
          )}

          {/* ✅ Terms and Conditions */}
          <div>
            <label className="block text-gray-700 font-semibold mb-1">
              Terms & Conditions
            </label>
            <textarea
              name="terms_and_conditions"
              value={formData.terms_and_conditions}
              onChange={handleChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-black"
              rows="4"
              placeholder="Enter terms and conditions..."
            ></textarea>
          </div>
                    <div>
            <label className="block text-gray-700 font-semibold mb-1">Biometric</label>
            <div className="flex gap-6 text-black">
              {["Yes", "No"].map((opt) => (
                <label key={opt} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="biometric_enabled"
                    value={opt}
                    checked={formData.biometric_enabled === opt}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        biometric_enabled: e.target.value,
                        biometric_type: e.target.value === "No" ? "" : prev.biometric_type,
                      }))
                    }
                  />
                  {opt}
                </label>
              ))}
            </div>

            {formData.biometric_enabled === "Yes" && (
              <div className="flex gap-3 mt-3">
                {["Thumb", "Face Recognition"].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, biometric_type: type }))}
                    className={`px-4 py-2 rounded-lg border font-semibold ${
                      formData.biometric_type === type
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-700 border-gray-300"
                    }`}
                  >
                    {type === "Thumb" ? "👍" : "🙂"} {type}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-blue-700 to-orange-500 text-white py-2 rounded-lg font-semibold hover:opacity-90 transition"
          >
            Update Company
          </button>

          {/* ✅ Show message below the button */}
          {message && (
            <p className="mt-3 text-center text-sm font-medium text-gray-700">
              {message}
            </p>
          )}
        </form>

        {/* ✅ Database Management — Super Admin only */}
        {isSuperAdmin && (
          <div className="mt-8 bg-white shadow-lg rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Database size={22} className="text-blue-700" />
              <h2 className="text-xl font-bold text-gray-800">
                Database Management
              </h2>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Backup (Excel or SQL) or permanently clear transaction data. Emptying a table
              cannot be undone — always take a backup first.
            </p>

            {/* Always side-by-side, even on small screens */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {DB_TABLES.map((entry) => {
                const status = dbStatus[entry.key];
                return (
                  <div
                    key={entry.key}
                    className="border border-gray-200 rounded-xl p-3 sm:p-4 flex flex-col gap-3"
                  >
                    <h3 className="font-semibold text-gray-800">{entry.label} Table</h3>
                    <p className="text-xs text-gray-400 break-words">
                      {entry.sources.map((s) => s.apiTable).join(" + ")}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleBackupExcel(entry)}
                        disabled={dbLoading[`${entry.key}-excel`]}
                        className="flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50"
                      >
                        <Download size={16} />
                        {dbLoading[`${entry.key}-excel`] ? "Backing up..." : "Excel"}
                      </button>

                      <button
                        onClick={() => handleBackupSQL(entry)}
                        disabled={dbLoading[`${entry.key}-sql`]}
                        className="flex items-center justify-center gap-1 px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        <FileCode2 size={16} />
                        {dbLoading[`${entry.key}-sql`] ? "Backing up..." : "SQL"}
                      </button>

                      <button
                        onClick={() => openEmptyModal(entry)}
                        className="flex items-center justify-center gap-1 px-3 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700"
                      >
                        <Trash2 size={16} />
                        Empty
                      </button>
                    </div>

                    {/* Inline status — always visible, doesn't rely on alert()/confirm()
                        which some in-app browsers/webviews block or discard. */}
                    {status && (
                      <p
                        className={`text-xs rounded-lg px-2 py-1 break-words ${
                          status.type === "error"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : "bg-green-50 text-green-700 border border-green-200"
                        }`}
                      >
                        {status.text}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ✅ Empty Table Confirmation Modal (two in-UI stages, no window.confirm) */}
      {emptyModal.open && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl shadow-md w-full max-w-sm text-black">
            {emptyStage === "type" && (
              <>
                <h2 className="text-xl font-bold mb-2 text-red-600">
                  Empty {emptyModal.label} Data
                </h2>
                <p className="text-sm text-gray-600 mb-4">
                  This will permanently delete <strong>all {emptyModal.label} rows</strong>
                  {emptyModal.key === "sales" && " (from both transactions_list and store_details)"}.
                  This cannot be undone. Type <strong>{emptyModal.label}</strong> below to confirm.
                </p>

                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={`Type "${emptyModal.label}" to confirm`}
                  className="w-full border rounded-lg px-3 py-2 mb-4 focus:ring-2 focus:ring-red-500"
                  autoFocus
                />

                {otpError && <p className="text-xs text-red-600 mb-3">{otpError}</p>}

                <div className="flex justify-end gap-2">
                  <button
                    onClick={closeEmptyModal}
                    className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleTypeConfirm}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Continue
                  </button>
                </div>
              </>
            )}

                        {emptyStage === "otp" && (
              <>
                <h2 className="text-xl font-bold mb-2 text-red-600">Technical Team Approval</h2>
                <p className="text-sm text-gray-700 mb-2">
                  An OTP has been sent to the technical team. Please contact them to get the OTP:
                </p>
                <a
                  href={`tel:+91${TECH_MOBILE}`}
                  className="block text-center text-lg font-bold text-blue-700 mb-4"
                >
                  📞 +91 {TECH_MOBILE}
                </a>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpValue}
                  onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full border rounded-lg px-3 py-2 mb-2 text-center tracking-widest text-lg focus:ring-2 focus:ring-red-500"
                  autoFocus
                />

                {otpError && <p className="text-xs text-red-600 mb-2">{otpError}</p>}

                <button
                  onClick={() => requestOtp(emptyModal.key)}
                  disabled={otpBusy || otpCooldown > 0}
                  className="text-sm text-blue-700 underline mb-4 disabled:opacity-50 disabled:no-underline"
                >
                  {otpCooldown > 0 ? `Resend OTP in ${otpCooldown}s` : "Resend OTP"}
                </button>

                <div className="flex justify-end gap-2">
                  <button
                    onClick={closeEmptyModal}
                    className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleVerifyOtp}
                    disabled={otpBusy || otpValue.length !== 6}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                  >
                    {otpBusy ? "Verifying..." : "Verify OTP"}
                  </button>
                </div>
              </>
            )}

            {emptyStage === "reconfirm" && (
              <>
                <div className="flex items-center gap-2 mb-2 text-red-600">
                  <AlertTriangle size={22} />
                  <h2 className="text-xl font-bold">Final confirmation</h2>
                </div>
                <p className="text-sm text-gray-700 mb-2">
                  You are about to <strong>permanently delete ALL {emptyModal.label} data</strong>
                  {emptyModal.key === "sales" && " (transactions_list + store_details)"}.
                </p>
                <p className="text-sm text-gray-700 mb-4">
                  This action <strong>cannot be undone</strong>. Have you already taken a backup?
                </p>

                {emptyProgress.running && (
                  <p className="text-sm text-gray-600 mb-3">
                    Deleting {emptyProgress.done} / {emptyProgress.total}...
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setEmptyStage("type")}
                    disabled={emptyProgress.running}
                    className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500 disabled:opacity-50"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleEmptyTable}
                    disabled={emptyProgress.running}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                  >
                    {emptyProgress.running ? "Deleting..." : "Yes, delete everything"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}

export default Company;