import React, { useEffect, useState } from "react";
import Layout from "../components/Layout";
import CountUp from "react-countup";
import { API_BASE } from "../api/config";
import { useAuth } from "../context/AuthContext";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Select from "react-select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useNavigate, useLocation } from "react-router-dom";
import { getRenewalStatus } from "../utils/renewal";
import RenewalNotice from "../components/RenewalNotice";
import {
  Settings,
  ArrowUpRight,
  ShoppingBag,
  Wallet,
  CreditCard,
  TrendingUp,
  ChefHat,
  UtensilsCrossed,
  Receipt,
  Clock,
  FileSpreadsheet,
  FileText,
  Printer,
} from "lucide-react";

/* ══════════════════════════════════════
   TOKENS
══════════════════════════════════════ */
const T = {
  ink: "#111827",
  sub: "#6b7280",
  border: "#f0f0f0",
  green: { bg: "#dcfce7", accent: "#16a34a", text: "#14532d" },
  orange: { bg: "#ffedd5", accent: "#ea580c", text: "#7c2d12" },
  red: { bg: "#fee2e2", accent: "#dc2626", text: "#7f1d1d" },
  violet: { bg: "#ede9fe", accent: "#7c3aed", text: "#3b0764" },
  blue: "#2563eb",
};
const PIE_COLORS = [
  "#16a34a",
  "#2563eb",
  "#ea580c",
  "#0d9488",
  "#7c3aed",
  "#e11d48",
];

/* ══════════════════════════════════════
   ROLE CHECK — who sees full dashboard
   loginType "1" = superadmin, "2" = admin
══════════════════════════════════════ */
const isAdminRole = (loginType) =>
  loginType === "1" || loginType === "2" || loginType === 1 || loginType === 2;

/* ══════════════════════════════════════
   WELCOME SCREEN — for non-admin roles
══════════════════════════════════════ */
const roleInfo = {
  3: {
    label: "Cashier",
    icon: Receipt,
    color: "#ea580c",
    bg: "#ffedd5",
    desc: "Manage checkouts and billing from the Checkout section.",
  },
  4: {
    label: "Kitchen Staff",
    icon: ChefHat,
    color: "#16a34a",
    bg: "#dcfce7",
    desc: "View and manage active kitchen orders from the Kitchen section.",
  },
  5: {
    label: "Waiter",
    icon: UtensilsCrossed,
    color: "#2563eb",
    bg: "#dbeafe",
    desc: "Take orders and manage tables from the Orders section.",
  },
  6: {
    label: "Delivery Staff",
    icon: Clock,
    color: "#7c3aed",
    bg: "#ede9fe",
    desc: "View your assigned deliveries from the Orders section.",
  },
};

function WelcomeScreen({ username, branch, loginType, branchName }) {
  const role = roleInfo[String(loginType)] || {
    label: "Staff",
    icon: UtensilsCrossed,
    color: "#6b7280",
    bg: "#f3f4f6",
    desc: "Use the navigation menu to access your assigned sections.",
  };
  const Icon = role.icon;
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const hour = time.getHours();
  const greeting =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  const timeStr = time.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const dateStr = time.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6"
      style={{
        background:
          "linear-gradient(135deg, #f8fafc 0%, #f0f4ff 50%, #f8fafc 100%)",
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');`}</style>

      {/* Clock */}
      <div className="text-center mb-10">
        <div
          className="text-5xl font-black tracking-tight mb-1"
          style={{ color: T.ink, fontVariantNumeric: "tabular-nums" }}
        >
          {timeStr}
        </div>
        <div className="text-sm font-medium" style={{ color: T.sub }}>
          {dateStr}
        </div>
      </div>

      {/* Main welcome card */}
      <div
        className="w-full max-w-md rounded-3xl p-8 text-center mb-6"
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          boxShadow: "0 8px 40px rgba(0,0,0,0.08)",
        }}
      >
        {/* Role icon */}
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-5"
          style={{ background: role.bg }}
        >
          <Icon size={36} style={{ color: role.color }} />
        </div>

        {/* Greeting */}
        <p className="text-sm font-semibold mb-1" style={{ color: T.sub }}>
          {greeting} 👋
        </p>
        <h1 className="text-3xl font-black mb-1" style={{ color: T.ink }}>
          {username || "Welcome"}
        </h1>

        {/* Role badge */}
        <div className="flex justify-center mb-4">
          <span
            className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full"
            style={{ background: role.bg, color: role.color }}
          >
            {role.label}
          </span>
        </div>

        {/* Restaurant name */}
        <div
          className="rounded-2xl px-5 py-3 mb-5"
          style={{ background: "#f8fafc", border: "1px solid #f0f0f0" }}
        >
          <p
            className="text-[10px] font-bold uppercase tracking-widest mb-1"
            style={{ color: T.sub }}
          >
            Restaurant
          </p>
          <p className="text-lg font-bold" style={{ color: T.ink }}>
            {branchName || branch || "—"}
          </p>
        </div>

        {/* Description */}
        <p className="text-sm leading-relaxed" style={{ color: T.sub }}>
          {role.desc}
        </p>
      </div>

      {/* Quick tip */}
      <div
        className="w-full max-w-md rounded-2xl px-5 py-3 flex items-center gap-3"
        style={{ background: "#fffbeb", border: "1px solid #fde68a" }}
      >
        <span className="text-lg">💡</span>
        <p className="text-xs font-medium" style={{ color: "#92400e" }}>
          Use the top navigation bar to access your sections. Contact your admin
          for any access issues.
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════
   SHARED UI
══════════════════════════════════════ */
const Card = ({ children, className = "", onClick }) => (
  <div
    onClick={onClick}
    className={`bg-white rounded-2xl ${onClick ? "cursor-pointer" : ""} ${className}`}
    style={{
      border: "1px solid #e5e7eb",
      boxShadow: "0 1px 4px rgba(0,0,0,0.05), 0 2px 12px rgba(0,0,0,0.04)",
      transition: "box-shadow .2s, transform .2s",
    }}
    onMouseEnter={
      onClick
        ? (e) => {
            e.currentTarget.style.boxShadow = "0 6px 28px rgba(0,0,0,0.10)";
            e.currentTarget.style.transform = "translateY(-1px)";
          }
        : undefined
    }
    onMouseLeave={
      onClick
        ? (e) => {
            e.currentTarget.style.boxShadow = "0 1px 4px rgba(0,0,0,0.05)";
            e.currentTarget.style.transform = "translateY(0)";
          }
        : undefined
    }
  >
    {children}
  </div>
);

const StatCard = ({ label, value, scheme, icon: Icon, onClick }) => (
  <div
    onClick={onClick}
    className={`rounded-2xl p-5 relative overflow-hidden ${onClick ? "cursor-pointer" : ""}`}
    style={{
      background: scheme.bg,
      border: `1.5px solid ${scheme.accent}22`,
      boxShadow: `0 2px 12px ${scheme.accent}18`,
      transition: "transform .2s, box-shadow .2s",
    }}
    onMouseEnter={
      onClick
        ? (e) => {
            e.currentTarget.style.transform = "translateY(-2px)";
            e.currentTarget.style.boxShadow = `0 8px 28px ${scheme.accent}30`;
          }
        : undefined
    }
    onMouseLeave={
      onClick
        ? (e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = `0 2px 12px ${scheme.accent}18`;
          }
        : undefined
    }
  >
    <Icon
      size={64}
      className="absolute -right-3 -bottom-3 opacity-[0.07]"
      style={{ color: scheme.accent }}
    />
    <div className="flex items-start justify-between mb-3">
      <span
        className="text-xs font-bold tracking-widest uppercase"
        style={{ color: scheme.accent }}
      >
        {label}
      </span>
      <div
        className="w-8 h-8 rounded-xl flex items-center justify-center"
        style={{ background: scheme.accent + "22" }}
      >
        <Icon size={14} style={{ color: scheme.accent }} />
      </div>
    </div>
    <p
      className="text-2xl font-black"
      style={{
        color: scheme.text,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}
    >
      <span style={{ fontSize: 13, fontWeight: 500, color: scheme.accent }}>
        ₹
      </span>
      <CountUp end={value} duration={1.4} separator="," decimals={0} />
    </p>
    {onClick && (
      <div className="flex items-center gap-1 mt-2">
        <ArrowUpRight size={11} style={{ color: scheme.accent }} />
        <span
          className="text-xs font-semibold"
          style={{ color: scheme.accent }}
        >
          View
        </span>
      </div>
    )}
  </div>
);

const Search = ({ value, onChange, placeholder }) => (
  <input
    type="text"
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    className="text-xs rounded-xl px-3 py-2 outline-none"
    style={{
      background: "#f9fafb",
      border: "1px solid #e5e7eb",
      color: T.ink,
      width: 140,
    }}
  />
);

const STitle = ({ children, badge, badgeColor }) => (
  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
    <h3
      className="text-sm font-bold"
      style={{ color: T.ink, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {children}
    </h3>
    {badge !== undefined && (
      <span
        className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
        style={{
          background: (badgeColor || T.blue) + "18",
          color: badgeColor || T.blue,
        }}
      >
        {badge}
      </span>
    )}
  </div>
);

const DTable = ({ cols, rows, emptyMsg, maxH = 210, compact = false }) => (
  <div
    className="rounded-xl overflow-hidden"
    style={{ border: "1px solid #f0f0f0" }}
  >
    <table className="w-full text-xs table-fixed">
      <thead>
        <tr style={{ background: "#f9fafb" }}>
          {cols.map((c, i) => (
            <th
              key={i}
              className={`px-3 py-2 font-semibold uppercase tracking-wide ${c.right ? "text-right" : "text-left"}`}
              style={{ color: T.sub, fontSize: 10, width: c.w }}
            >
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
    </table>
    <div style={{ maxHeight: maxH, overflowY: "auto" }}>
      <table className="w-full text-xs table-fixed">
        <tbody>
          {rows.length > 0 ? (
            rows.map((row, i) => (
              <tr
                key={i}
                style={{ borderTop: "1px solid #f5f5f5" }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "#fafafa")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "white")
                }
              >
                {row.map((cell, j) => (
                  <td
                    key={j}
                    className={`px-3 ${compact ? "py-1.5" : "py-2.5"} ${cols[j]?.right ? "text-right" : ""} ${cell?.bold ? "font-semibold" : ""}`}
                    style={{ color: cell?.color || T.ink, width: cols[j]?.w }}
                  >
                    {cell?.label ?? cell}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={cols.length}
                className="px-3 py-8 text-center text-xs"
                style={{ color: T.sub }}
              >
                {emptyMsg}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);

const TFooter = ({ pairs }) => (
  <div
    className="flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-b-xl"
    style={{
      background: "#f9fafb",
      borderTop: "1px solid #f0f0f0",
      color: T.ink,
    }}
  >
    <span>Total</span>
    <div className="flex gap-5">
      {pairs.map((p, i) => (
        <span key={i}>{p}</span>
      ))}
    </div>
  </div>
);

const CTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-xl px-3 py-2.5 text-xs shadow-lg"
      style={{
        background: "#111827",
        color: "#fff",
        border: "none",
        minWidth: 140,
      }}
    >
      <p className="mb-1.5 font-semibold text-gray-400">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full"
              style={{ background: p.color }}
            />
            <span style={{ color: "#d1d5db" }}>{p.name}</span>
          </div>
          <span className="font-semibold" style={{ color: p.color }}>
            ₹{Number(p.value).toLocaleString("en-IN")}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ══════════════════════════════════════
   EXPORT HELPERS (Excel / PDF / Print)
══════════════════════════════════════ */
const exportToExcel = (rows, columns, filename, title, dateRange, totalRow) => {
  const sheetRows = [];
  sheetRows.push([title]);
  sheetRows.push([`Generated: ${new Date().toLocaleString("en-IN")}`]);
  if (dateRange) {
    sheetRows.push([`Period: ${dateRange.from} to ${dateRange.to}`]);
  }
  sheetRows.push([]); // blank spacer row
  sheetRows.push(columns);
  rows.forEach((r) => sheetRows.push(r));
  if (totalRow) {
    sheetRows.push(totalRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, title || "Sheet1");
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

const exportToPDF = (rows, columns, filename, title, dateRange, totalRow) => {
  const doc = new jsPDF();
  doc.setFontSize(13);
  doc.text(title, 14, 15);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleString("en-IN")}`, 14, 21);
  if (dateRange) {
    doc.text(`Period: ${dateRange.from} to ${dateRange.to}`, 14, 26);
  }
  doc.setTextColor(0);
  autoTable(doc, {
    head: [columns],
    body: rows,
    foot: totalRow ? [totalRow] : undefined,
    startY: dateRange ? 31 : 26,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [17, 24, 39] },
    footStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: "bold" },
  });
  doc.save(`${filename}.pdf`);
};

const printTable = (rows, columns, title, dateRange, totalRow) => {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return; // popup blocked
  const html = `
    <html>
      <head>
        <title>${title}</title>
        <style>
          body{font-family:'Plus Jakarta Sans',Arial,sans-serif;padding:24px;color:#111827;}
          h2{margin-bottom:4px;}
          p{margin-top:0;color:#6b7280;font-size:12px;margin-bottom:4px;}
          table{width:100%;border-collapse:collapse;font-size:11px;margin-top:16px;}
          th,td{border:1px solid #e5e7eb;padding:5px 8px;text-align:left;}
          th{background:#f9fafb;text-transform:uppercase;font-size:9px;letter-spacing:.05em;color:#6b7280;}
          tr:nth-child(even){background:#fafafa;}
          tfoot td{background:#f3f4f6;font-weight:700;border-top:2px solid #d1d5db;}
        </style>
      </head>
      <body>
        <h2>${title}</h2>
        <p>Generated on ${new Date().toLocaleString("en-IN")}</p>
        ${dateRange ? `<p><strong>Period:</strong> ${dateRange.from} to ${dateRange.to}</p>` : ""}
        <table>
          <thead><tr>${columns.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
          <tbody>${rows
            .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
            .join("")}</tbody>
          ${totalRow ? `<tfoot><tr>${totalRow.map((c) => `<td>${c}</td>`).join("")}</tr></tfoot>` : ""}
        </table>
      </body>
    </html>`;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
};

const ExportButtons = ({ onExcel, onPDF, onPrint }) => {
  const btn = {
    width: 26,
    height: 26,
    borderRadius: 8,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    cursor: "pointer",
  };
  return (
    <div className="flex items-center gap-1.5">
      <button onClick={onExcel} title="Export Excel" style={btn}>
        <FileSpreadsheet size={13} style={{ color: "#16a34a" }} />
      </button>
      <button onClick={onPDF} title="Export PDF" style={btn}>
        <FileText size={13} style={{ color: "#dc2626" }} />
      </button>
      <button onClick={onPrint} title="Print" style={btn}>
        <Printer size={13} style={{ color: "#2563eb" }} />
      </button>
    </div>
  );
};

/* ══════════════════════════════════════
   DASHBOARD
══════════════════════════════════════ */
function Dashboard() {
  const { branch, loginType, username } = useAuth();
  const navigate = useNavigate();

    const location = useLocation();
  const [renewalPopup, setRenewalPopup] = useState({ show: false, info: null, company: null });

  useEffect(() => {
    if (!location.state?.renewalBlocked) return;

    const loadRenewal = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company`
        );
        const json = await res.json();
        if (json.status === "ok" && json.data?.length > 0) {
          const company = json.data[0];
          const info = getRenewalStatus(company);
          if (info.state === "blocked") {
            setRenewalPopup({ show: true, info, company });
          }
        }
      } catch (e) {
        console.error("Renewal popup error:", e);
      }
    };

    loadRenewal();
  }, [location.state]);

  const renewalModal = renewalPopup.show ? (
    <RenewalNotice
      info={renewalPopup.info}
      company={renewalPopup.company}
      closeLabel="OK"
      onClose={() => {
        setRenewalPopup({ show: false, info: null, company: null });
        navigate("/dashboard", { replace: true, state: {} });
      }}
    />
  ) : null;

  // ── Fetch branch display name for welcome screen ──
  const [branchName, setBranchName] = useState("");
  useEffect(() => {
    if (!branch) return;
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d) && d[0]?.name) setBranchName(d[0].name);
      })
      .catch(() => {});
  }, [branch]);

  // ── GATE: non-admin roles see welcome screen ──
  if (!isAdminRole(loginType)) {
        return (
      <Layout>
        <WelcomeScreen
          username={username}
          branch={branch}
          loginType={loginType}
          branchName={branchName}
        />
        {renewalModal}
      </Layout>
    );
  }

  // ── Everything below only renders for admin/superadmin ──
    return (
    <>
      <AdminDashboard branch={branch} loginType={loginType} navigate={navigate} />
      {renewalModal}
    </>
  );
}

/* ══════════════════════════════════════
   ADMIN DASHBOARD (extracted so non-
   admins never execute any of this code)
══════════════════════════════════════ */
function AdminDashboard({ branch, loginType, navigate }) {
  const getTodayStart = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T00:00`;
  };
  const getTodayEnd = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T23:59`;
  };

  const [fromDate, setFromDate] = useState(getTodayStart());
  const [toDate, setToDate] = useState(getTodayEnd());
  const [showTimeSettings, setShowTimeSettings] = useState(false);
  const [startTime, setStartTime] = useState(
    localStorage.getItem("dashboardStart") || "00:00",
  );
  const [endTime, setEndTime] = useState(
    localStorage.getItem("dashboardEnd") || "23:59",
  );

  const applyBusinessTime = (s = startTime, e = endTime) => {
    const d = new Date();
    const Y = d.getFullYear(),
      M = String(d.getMonth() + 1).padStart(2, "0"),
      D = String(d.getDate()).padStart(2, "0");
    setFromDate(`${Y}-${M}-${D}T${s}`);
    setToDate(`${Y}-${M}-${D}T${e}`);
  };

  useEffect(() => {
    const s = localStorage.getItem("dashboardStart");
    const e = localStorage.getItem("dashboardEnd");
    if (s && e) {
      setStartTime(s);
      setEndTime(e);
      const d = new Date();
      const Y = d.getFullYear(),
        M = String(d.getMonth() + 1).padStart(2, "0"),
        D = String(d.getDate()).padStart(2, "0");
      setFromDate(`${Y}-${M}-${D}T${s}`);
      setToDate(`${Y}-${M}-${D}T${e}`);
    }
  }, []);

  const [dashboardData, setDashboardData] = useState({
    total_sales: 0,
    total_payment_credit: 0,
    total_payment_debit: 0,
    profit_and_loss: 0,
  });
  const [storeDetails, setStoreDetails] = useState([]);
  const [tableDetails, setTableDetails] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchTableTerm, setSearchTableTerm] = useState("");
  const [tableItemDetails, setTableItemDetails] = useState([]);
  const [ingredientOutstanding, setIngredientOutstanding] = useState([]);
  const [searchIngredient, setSearchIngredient] = useState("");
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [monthlySalesData, setMonthlySalesData] = useState([]);
  const [monthlyAllData, setMonthlyAllData] = useState([]);
  
  // Group filter states for Sales Details
  const [groupsList, setGroupsList] = useState([]);
  const [selectedGroupFilter, setSelectedGroupFilter] = useState({ value: "all", label: "All Groups" });

  const [saleAmountDetails, setSaleAmountDetails] = useState({
    subtotal: 0,
    discount: 0,
    voucher: 0,
    additional: 0,
    roundoff: 0,
    invoice: 0,
    cash: 0,
    phonepe: 0,
    gpay: 0,
    paytm: 0,
    due: 0,
  });

  const fmtD = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const getBarDefault = () => {
    const n = new Date();
    return {
      from: fmtD(new Date(n.getFullYear(), n.getMonth() - 2, 1)),
      to: fmtD(new Date(n.getFullYear(), n.getMonth() + 1, 0)),
    };
  };
  const getLineDefault = () => {
    const n = new Date();
    return {
      from: fmtD(new Date(n.getFullYear(), n.getMonth(), 1)),
      to: fmtD(n),
    };
  };

  const [chartFrom, setChartFrom] = useState(getBarDefault().from);
  const [chartTo, setChartTo] = useState(getBarDefault().to);
  const [lineFrom, setLineFrom] = useState(getLineDefault().from);
  const [lineTo, setLineTo] = useState(getLineDefault().to);

  // Custom select styles matching react-select convention
  const customSelectStyles = {
    control: (provided) => ({
      ...provided,
      backgroundColor: "#f9fafb",
      borderColor: "#e5e7eb",
      minHeight: "34px",
      borderRadius: "12px",
      fontSize: "12px",
      boxShadow: "none",
    }),
    singleValue: (provided) => ({
      ...provided,
      color: T.ink,
    }),
    input: (provided) => ({
      ...provided,
      color: T.ink,
      fontSize: "12px",
    }),
    placeholder: (provided) => ({
      ...provided,
      color: T.sub,
      fontSize: "12px",
    }),
    menu: (provided) => ({
      ...provided,
      backgroundColor: "#ffffff",
      zIndex: 9999,
      fontSize: "12px",
      borderRadius: "12px",
      overflow: "hidden",
      border: "1px solid #e5e7eb",
    }),
    option: (provided, state) => ({
      ...provided,
      backgroundColor: state.isFocused ? "#f3f4f6" : "#ffffff",
      color: T.ink,
      fontSize: "12px",
    }),
  };

  useEffect(() => {
    fetchBranches();
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=groups`,
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setGroupsList(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMonthlySales = async (br, from = chartFrom, to = chartTo) => {
    if (!br) return;
    try {
      const fD = (d) => {
        const dt = new Date(d);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      };
      const fDT = (d, isEnd = false) =>
        `${fD(d)} ${isEnd ? "23:59:59" : "00:00:00"}`;
      const fromDt = new Date(from),
        toDt = new Date(to);
      const sameMonth =
        fromDt.getFullYear() === toDt.getFullYear() &&
        fromDt.getMonth() === toDt.getMonth();
      const months = [];
      if (sameMonth) {
        const cursor = new Date(fromDt);
        while (cursor <= toDt) {
          const day = new Date(cursor);
          months.push({
            label: `${day.getDate()}`,
            from: fDT(day),
            to: fDT(day, true),
          });
          cursor.setDate(cursor.getDate() + 1);
        }
      } else {
        const cursor = new Date(fromDt.getFullYear(), fromDt.getMonth(), 1);
        while (cursor <= toDt) {
          const me = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
          const es = new Date(cursor) < fromDt ? fromDt : new Date(cursor);
          const ee = me > toDt ? toDt : me;
          months.push({
            label: cursor.toLocaleString("default", { month: "short" }),
            from: fDT(es),
            to: fDT(ee, true),
          });
          cursor.setMonth(cursor.getMonth() + 1);
        }
      }
      const results = await Promise.all(
        months.map(async (m) => {
          try {
            const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_totals_to_dashboard&from_date=${m.from}&to_date=${m.to}&branch=${encodeURIComponent(br)}`;
            const data = await (await fetch(url)).json();
            return {
              month: m.label,
              Sales:
                data.status === "success" ? Number(data.total_sales || 0) : 0,
            };
          } catch {
            return { month: m.label, Sales: 0 };
          }
        }),
      );
      setMonthlySalesData(results);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (selectedBranch) fetchMonthlySales(selectedBranch, chartFrom, chartTo);
  }, [selectedBranch, chartFrom, chartTo]);

  const fetchMonthlyAll = async (br, from = lineFrom, to = lineTo) => {
    if (!br) return;
    try {
      const fD = (d) => {
        const dt = new Date(d);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      };
      const fDT = (d, isEnd = false) =>
        `${fD(d)} ${isEnd ? "23:59:59" : "00:00:00"}`;
      const fromDt = new Date(from),
        toDt = new Date(to);
      const sameMonth =
        fromDt.getFullYear() === toDt.getFullYear() &&
        fromDt.getMonth() === toDt.getMonth();
      const months = [];
      if (sameMonth) {
        const cursor = new Date(fromDt);
        while (cursor <= toDt) {
          const day = new Date(cursor);
          months.push({
            label: `${day.getDate()} ${day.toLocaleString("default", { month: "short" })}`,
            from: fDT(day),
            to: fDT(day, true),
            fromD: fD(day),
            toD: fD(day),
          });
          cursor.setDate(cursor.getDate() + 1);
        }
      } else {
        const cursor = new Date(fromDt.getFullYear(), fromDt.getMonth(), 1);
        while (cursor <= toDt) {
          const me = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
          const es = new Date(cursor) < fromDt ? fromDt : new Date(cursor);
          const ee = me > toDt ? toDt : me;
          months.push({
            label: cursor.toLocaleString("default", { month: "short" }),
            from: fDT(es),
            to: fDT(ee, true),
            fromD: fD(es),
            toD: fD(ee),
          });
          cursor.setMonth(cursor.getMonth() + 1);
        }
      }
      const results = await Promise.all(
        months.map(async (m) => {
          try {
            const dash = await (
              await fetch(
                `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_totals_to_dashboard&from_date=${m.from}&to_date=${m.to}&branch=${encodeURIComponent(br)}`,
              )
            ).json();
            const sales =
              dash.status === "success" ? Number(dash.total_sales || 0) : 0;
            const receipts =
              dash.status === "success"
                ? Number(dash.total_payment_credit || 0)
                : 0;
            const payments =
              dash.status === "success"
                ? Number(dash.total_payment_debit || 0)
                : 0;
            const ledger = await (
              await fetch(
                `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_account_ledger&from_date=${m.fromD}&to_date=${m.toD}&branch=${encodeURIComponent(br)}&account=all`,
              )
            ).json();
            let purchase = 0;
            if (Array.isArray(ledger?.transactions)) {
              purchase = ledger.transactions
                .filter((r) =>
                  String(r.description || "").startsWith("Purchase"),
                )
                .reduce((s, r) => s + Number(r.credit || 0), 0);
            }
            return {
              month: m.label,
              Sales: sales,
              Receipts: receipts,
              Payments: payments,
              Purchase: purchase,
            };
          } catch {
            return {
              month: m.label,
              Sales: 0,
              Receipts: 0,
              Payments: 0,
              Purchase: 0,
            };
          }
        }),
      );
      setMonthlyAllData(results);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (selectedBranch) fetchMonthlyAll(selectedBranch, lineFrom, lineTo);
  }, [selectedBranch, lineFrom, lineTo]);

  const fetchBranches = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=status`,
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        setBranches(data);
        if (branch) setSelectedBranch(branch);
        else if (data.length > 0) setSelectedBranch(data[0].name);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSaleAmountBreakdown = async (from = fromDate, to = toDate) => {
    if (!selectedBranch) return;
    try {
      const fmt = (dt, isEnd = false) => {
        const d = new Date(dt);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${isEnd ? "59" : "00"}`;
      };
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_billing_details_by_datetime&from_datetime=${encodeURIComponent(fmt(from))}&to_datetime=${encodeURIComponent(fmt(to, true))}&condition=branch&branch=${encodeURIComponent(selectedBranch)}`;
      const data = await (await fetch(url)).json();

      if (Array.isArray(data)) {
        const totals = data.reduce(
          (acc, item) => {
            if (Number(item.cancel_status) === 1) return acc;
            const invoiceVal = parseFloat(item.invoice_value) || 0;
            const cashAmt = parseFloat(item.cash) || 0;
            const onlineAmt = parseFloat(item.online_cash) || 0;

            acc.subtotal += parseFloat(item.subtotal) || 0;
            acc.discount += parseFloat(item.invoice_disc_amt) || 0;
            acc.voucher += parseFloat(item.coupon_discount) || 0;
            acc.additional += parseFloat(item.invoice_additional_charges) || 0;
            acc.roundoff += parseFloat(item.adjust_amount) || 0;
            acc.invoice += invoiceVal;

            acc.cash += cashAmt;

            const mode = (item.payment_mode || "").trim().toLowerCase();
            if (onlineAmt > 0) {
              if (mode === "phonepe") acc.phonepe += onlineAmt;
              else if (mode === "paytm") acc.paytm += onlineAmt;
              else if (mode === "gpay" || mode === "google pay") acc.gpay += onlineAmt;
              else acc.cash += onlineAmt;
            }

            const paid = cashAmt + onlineAmt;
            const gap = invoiceVal - paid;
            if (gap > 0.5) {
              acc.due += gap;
            }

            return acc;
          },
          { subtotal: 0, discount: 0, voucher: 0, additional: 0, roundoff: 0, invoice: 0, cash: 0, phonepe: 0, gpay: 0, paytm: 0, due: 0 }
        );
        setSaleAmountDetails(totals);
      } else {
        setSaleAmountDetails({ subtotal: 0, discount: 0, voucher: 0, additional: 0, roundoff: 0, invoice: 0, cash: 0, phonepe: 0, gpay: 0, paytm: 0, due: 0 });
      }
    } catch (e) {
      console.error(e);
      setSaleAmountDetails({ subtotal: 0, discount: 0, voucher: 0, additional: 0, roundoff: 0, invoice: 0, cash: 0, phonepe: 0, gpay: 0, paytm: 0, due: 0 });
    }
  };

  const fetchDashboardData = async (from = fromDate, to = toDate) => {
    try {
      const fmt = (dt, isEnd = false) => {
        const d = new Date(dt);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${isEnd ? "59" : "00"}`;
      };
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_totals_to_dashboard&from_date=${fmt(from)}&to_date=${fmt(to, true)}&branch=${encodeURIComponent(selectedBranch)}`;
      const data = await (await fetch(url)).json();
      
      if (data.status === "success") {
        const rawStore = data.arr_store_details || [];
        
        // 🔄 GROUP BY ITEM NAME TO PREVENT DUPLICATES/REPETITION
        const groupedMap = {};
        rawStore.forEach((item) => {
          const itemName = (item.item_name || "").trim();
          if (!itemName) return;

          const qty = Number(item.total_qty || item.item_qty || 0);
          const subtotal = Number(item.total_subtotal || item.subtotal || 0);

          if (groupedMap[itemName]) {
            groupedMap[itemName].total_qty += qty;
            groupedMap[itemName].total_subtotal += subtotal;
          } else {
            groupedMap[itemName] = {
              ...item,
              item_name: itemName,
              total_qty: qty,
              total_subtotal: subtotal,
            };
          }
        });

        const aggregatedStore = Object.values(groupedMap);

        setStoreDetails(aggregatedStore);
        setTableDetails(data.arr_table_details || []);
        setDashboardData({
          total_sales: Number(data.total_sales || 0),
          total_payment_credit: Number(data.total_payment_credit || 0),
          total_payment_debit: Number(data.total_payment_debit || 0),
          profit_and_loss: Number(data.profit_and_loss || 0),
        });
      } else {
        setDashboardData({
          total_sales: 0,
          total_payment_credit: 0,
          total_payment_debit: 0,
          profit_and_loss: 0,
        });
        setStoreDetails([]);
        setTableDetails([]);
      }
    } catch (e) {
      console.error(e);
      setStoreDetails([]);
      setTableDetails([]);
    }
  };

  const fetchLiveKOT = async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_today_kots&condition=branch&branch=${selectedBranch}`,
      );
      const result = await res.json();
      if (Array.isArray(result)) {
        setTableItemDetails(
          result
            .filter(
              (k) =>
                Number(k.kot_status) === 0 &&
                Number(k.kot_running_status) !== 5,
            )
            .map((k) => ({
              table_name: k.table_name,
              item_name: k.item_name,
              total_qty: Number(k.item_qty),
            })),
        );
      } else setTableItemDetails([]);
    } catch (e) {
      setTableItemDetails([]);
    }
  };

  useEffect(() => {
    if (!selectedBranch) return;
    fetchLiveKOT();
    const iv = setInterval(fetchLiveKOT, 5000);
    return () => clearInterval(iv);
  }, [selectedBranch]);

  useEffect(() => {
    if (!selectedBranch) return;
    const t = setTimeout(() => {
      fetchDashboardData(fromDate, toDate);
      fetchIngredientOutstanding();
      fetchSaleAmountBreakdown(fromDate, toDate);
    }, 600);
    return () => clearTimeout(t);
  }, [fromDate, toDate, selectedBranch]);

  const fetchIngredientOutstanding = async () => {
    if (!selectedBranch) return;
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_ingredient_outstanding&branch=${encodeURIComponent(selectedBranch)}&from_date=${fromDate}&to_date=${toDate}`,
      );
      const result = await res.json();
      const rows = Array.isArray(result) ? result : result?.data || [];
      setIngredientOutstanding(
        rows.map((item, idx) => ({
          sno: idx + 1,
          item_name: item.item_name,
          purchase_qty: Number(item.purchase_qty || 0),
          issue_qty: Number(item.issue_qty || 0),
          closing_qty:
            Number(item.purchase_qty || 0) - Number(item.issue_qty || 0),
        })),
      );
    } catch (e) {
      setIngredientOutstanding([]);
    }
  };

  // Filter storeDetails by search and group filter
  const filteredStore = (storeDetails || []).filter((i) => {
    const matchesSearch = i.item_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGroup =
      selectedGroupFilter.value === "all" ||
      String(i.group_name || i.group || "").toLowerCase() === String(selectedGroupFilter.value).toLowerCase();
    return matchesSearch && matchesGroup;
  });

  const filteredTables = (tableDetails || []).filter((t) =>
    t.table_name?.toLowerCase().includes(searchTableTerm.toLowerCase()),
  );
  const filteredIngred = (ingredientOutstanding || []).filter((i) =>
    i.item_name?.toLowerCase().includes(searchIngredient.toLowerCase()),
  );
  const totalSalesQty = filteredStore.reduce(
    (s, i) => s + Number(i.total_qty || i.item_qty || 0),
    0,
  );
  const totalSalesAmt = filteredStore.reduce(
    (s, i) => s + Number(i.total_subtotal || i.subtotal || 0),
    0,
  );
  const totalTableAmt = filteredTables.reduce(
    (s, t) => s + Number(t.invoice_value || 0),
    0,
  );
  const pieData = filteredStore
    .slice(0, 6)
    .map((i) => ({
      name: i.item_name,
      value: Number(i.total_subtotal || i.subtotal || 0),
    }));

  return (
    <Layout>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap');
        .dash-pg{font-family:'Plus Jakarta Sans',sans-serif;}
        input[type="datetime-local"],input[type="time"],select{color-scheme:light;}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-thumb{background:#e5e7eb;border-radius:99px;}
        @keyframes fu{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
        .fu{animation:fu .35s ease both;}
        .d1{animation-delay:.04s}.d2{animation-delay:.08s}.d3{animation-delay:.12s}
        .d4{animation-delay:.16s}.d5{animation-delay:.20s}.d6{animation-delay:.24s}
      `}</style>

      <div className="dash-pg min-h-screen p-4 md:p-6">
        {/* TOP FILTER BAR */}
        <div
          className="fu d1 bg-white rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 mb-6"
          style={{
            border: "1px solid #e5e7eb",
            boxShadow: "0 1px 6px rgba(0,0,0,0.06)",
          }}
        >
          <div>
            <h1 className="text-base font-bold" style={{ color: T.ink }}>
              Dashboard Overview
            </h1>
            <p className="text-xs mt-0.5" style={{ color: T.sub }}>
              Filters apply to stat cards, sales and ingredient data
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { v: fromDate, s: setFromDate },
              { v: toDate, s: setToDate },
            ].map((dt, i) => (
              <input
                key={i}
                type="datetime-local"
                value={dt.v}
                onChange={(e) => dt.s(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl outline-none"
                style={{
                  background: "#f9fafb",
                  border: "1px solid #e5e7eb",
                  color: T.ink,
                }}
              />
            ))}
            {["1", "2"].includes(String(loginType)) && (
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl outline-none"
                style={{
                  background: "#f9fafb",
                  border: "1px solid #e5e7eb",
                  color: T.ink,
                }}
              >
                <option value="">Select Branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            <div className="relative group">
              <button
                onClick={() => setShowTimeSettings(true)}
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                style={{ background: "#f9fafb", border: "1px solid #e5e7eb" }}
              >
                <Settings size={14} style={{ color: T.sub }} />
              </button>
              <div
                className="absolute right-0 top-11 z-[999] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                style={{ whiteSpace: "nowrap" }}
              >
                <div className="absolute -top-1.5 right-3 w-3 h-3 bg-gray-800 rotate-45" />
                <div className="bg-gray-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg">
                  Set Business Time
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STAT CARDS */}
        <div className="fu d2 grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard
            label="Sales"
            value={dashboardData.total_sales}
            scheme={T.green}
            icon={ShoppingBag}
            onClick={() => navigate("/sales")}
          />
          <StatCard
            label="Receipts"
            value={dashboardData.total_payment_credit}
            scheme={T.orange}
            icon={Wallet}
            onClick={() => navigate("/payments")}
          />
          <StatCard
            label="Payments"
            value={dashboardData.total_payment_debit}
            scheme={T.red}
            icon={CreditCard}
            onClick={() => navigate("/payments")}
          />
          <StatCard
            label="Profit/Loss"
            value={dashboardData.profit_and_loss}
            scheme={T.violet}
            icon={TrendingUp}
          />
        </div>

        {/* ROW 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-4">
          <Card className="fu d3 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ background: "#dc2626" }}
                />
                <STitle>Live KOT</STitle>
              </div>
              <span
                className="text-xs font-bold px-2.5 py-1 rounded-full"
                style={{ background: "#fee2e2", color: "#dc2626" }}
              >
                {tableItemDetails.length} active
              </span>
            </div>
            <DTable
              cols={[
                { label: "#", w: "10%" },
                { label: "Table", w: "25%" },
                { label: "Item", w: "45%" },
                { label: "Qty", right: true, w: "20%" },
              ]}
              rows={tableItemDetails.map((r, i) => [
                { label: i + 1, color: T.sub },
                { label: r.table_name, bold: true },
                r.item_name,
                { label: r.total_qty.toLocaleString(), right: true },
              ])}
              emptyMsg="No active kitchen orders"
            />
          </Card>

          {/* Sales Details Panel with Compact Rows and Searchable Group Dropdown */}
          <Card className="fu d4 p-5">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <STitle>Sales Details</STitle>
              <div className="flex items-center gap-2 flex-wrap">
                <div style={{ width: 130 }}>
                  <Select
                    styles={customSelectStyles}
                    options={[
                      { value: "all", label: "All Groups" },
                      ...groupsList.map((g) => ({
                        value: g.item_name,
                        label: g.item_name,
                      })),
                    ]}
                    value={selectedGroupFilter}
                    onChange={(selected) =>
                      setSelectedGroupFilter(selected || { value: "all", label: "All Groups" })
                    }
                    isClearable={false}
                    placeholder="Filter Group..."
                  />
                </div>
                <Search
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search item..."
                />
                <ExportButtons
                  onExcel={() =>
                    exportToExcel(
                      filteredStore.map((item, i) => [
                        i + 1,
                        item.item_name,
                        Number(item.total_qty || item.item_qty || 0),
                        Number(item.total_subtotal || item.subtotal || 0),
                      ]),
                      ["#", "Item", "Qty", "Amount"],
                      "sales_details",
                      "Sales Details",
                      { from: fromDate, to: toDate },
                      ["", "Total", totalSalesQty, totalSalesAmt],
                    )
                  }
                  onPDF={() =>
                    exportToPDF(
                      filteredStore.map((item, i) => [
                        i + 1,
                        item.item_name,
                        Number(item.total_qty || item.item_qty || 0),
                        `Rs. ${Number(item.total_subtotal || item.subtotal || 0).toFixed(2)}`,
                      ]),
                      ["#", "Item", "Qty", "Amount"],
                      "sales_details",
                      "Sales Details",
                      { from: fromDate, to: toDate },
                      ["", "Total", totalSalesQty, `Rs. ${totalSalesAmt.toFixed(2)}`],
                    )
                  }
                  onPrint={() =>
                    printTable(
                      filteredStore.map((item, i) => [
                        i + 1,
                        item.item_name,
                        Number(item.total_qty || item.item_qty || 0),
                        `₹${Number(item.total_subtotal || item.subtotal || 0).toFixed(2)}`,
                      ]),
                      ["#", "Item", "Qty", "Amount"],
                      "Sales Details",
                      { from: fromDate, to: toDate },
                      ["", "Total", totalSalesQty, `₹${totalSalesAmt.toFixed(2)}`],
                    )
                  }
                />
              </div>
            </div>
            <DTable
              compact={true}
              maxH={190}
              cols={[
                { label: "#", w: "8%" },
                { label: "Item", w: "42%" },
                { label: "Qty", right: true, w: "20%" },
                { label: "Amount", right: true, w: "30%" },
              ]}
              rows={filteredStore.map((item, i) => [
                { label: i + 1, color: T.sub },
                item.item_name,
                {
                  label: Number(
                    item.total_qty || item.item_qty || 0,
                  ).toLocaleString(),
                  right: true,
                },
                {
                  label:
                    "₹" +
                    Number(item.total_subtotal || item.subtotal || 0).toFixed(
                      2,
                    ),
                  right: true,
                },
              ])}
              emptyMsg="No records found"
            />
            {filteredStore.length > 0 && (
              <TFooter
                pairs={[
                  `${totalSalesQty.toLocaleString()} units`,
                  `₹${totalSalesAmt.toFixed(2)}`,
                ]}
              />
            )}
          </Card>

          <Card className="fu d5 p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <STitle>Table Details</STitle>
              <div className="flex items-center gap-2 flex-wrap">
                <Search
                  value={searchTableTerm}
                  onChange={(e) => setSearchTableTerm(e.target.value)}
                  placeholder="Search table..."
                />
                <ExportButtons
                  onExcel={() =>
                    exportToExcel(
                      filteredTables.map((t, i) => [
                        i + 1,
                        t.table_name,
                        Number(t.invoice_value || 0),
                      ]),
                      ["#", "Table", "Amount"],
                      "table_details",
                      "Table Details",
                      { from: fromDate, to: toDate },
                      ["", "Total", totalTableAmt],
                    )
                  }
                  onPDF={() =>
                    exportToPDF(
                      filteredTables.map((t, i) => [
                        i + 1,
                        t.table_name,
                        `Rs. ${Number(t.invoice_value || 0).toFixed(2)}`,
                      ]),
                      ["#", "Table", "Amount"],
                      "table_details",
                      "Table Details",
                      { from: fromDate, to: toDate },
                      ["", "Total", `Rs. ${totalTableAmt.toFixed(2)}`],
                    )
                  }
                  onPrint={() =>
                    printTable(
                      filteredTables.map((t, i) => [
                        i + 1,
                        t.table_name,
                        `₹${Number(t.invoice_value || 0).toFixed(2)}`,
                      ]),
                      ["#", "Table", "Amount"],
                      "Table Details",
                      { from: fromDate, to: toDate },
                      ["", "Total", `₹${totalTableAmt.toFixed(2)}`],
                    )
                  }
                />
              </div>
            </div>
            <DTable
              cols={[
                { label: "#", w: "10%" },
                { label: "Table", w: "55%" },
                { label: "Amount", right: true, w: "35%" },
              ]}
              rows={filteredTables.map((t, i) => [
                { label: i + 1, color: T.sub },
                t.table_name,
                {
                  label: "₹" + Number(t.invoice_value || 0).toFixed(2),
                  right: true,
                },
              ])}
              emptyMsg="No records found"
            />
            {filteredTables.length > 0 && (
              <TFooter pairs={[`₹${totalTableAmt.toFixed(2)}`]} />
            )}
          </Card>
        </div>

        {/* SALE AMOUNT BREAKDOWN */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <Card className="fu p-5">
            <STitle>Sale Amount Breakdown</STitle>
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #f0f0f0" }}>
              {[
                { label: "Subtotal", value: saleAmountDetails.subtotal },
                { label: "Discount", value: saleAmountDetails.discount },
                { label: "Voucher", value: saleAmountDetails.voucher },
                { label: "Additional Charges", value: saleAmountDetails.additional },
                { label: "Roundoff", value: saleAmountDetails.roundoff },
              ].map((row, i) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between px-4 py-2 text-xs"
                  style={{ borderTop: i === 0 ? "none" : "1px solid #f5f5f5", color: T.sub }}
                >
                  <span className="font-medium">{row.label}</span>
                  <span className="font-semibold" style={{ color: T.ink }}>
                    ₹{row.value.toFixed(2)}
                  </span>
                </div>
              ))}
              <div
                className="flex items-center justify-between px-4 py-3 text-sm font-bold"
                style={{ background: "#f9fafb", borderTop: "1px solid #f0f0f0", color: T.ink }}
              >
                <span>Invoice Value</span>
                <span>₹{saleAmountDetails.invoice.toFixed(2)}</span>
              </div>
            </div>
          </Card>

          <Card className="fu p-5">
            <STitle>Payment Mode Breakdown</STitle>
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #f0f0f0" }}>
              {[
                { label: "Cash", value: saleAmountDetails.cash, color: "#16a34a" },
                { label: "PhonePe", value: saleAmountDetails.phonepe, color: "#7c3aed" },
                { label: "GPay", value: saleAmountDetails.gpay, color: "#2563eb" },
                { label: "Paytm", value: saleAmountDetails.paytm, color: "#0d9488" },
                { label: "Due / Unpaid", value: saleAmountDetails.due, color: "#dc2626" },
              ].map((row, i) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between px-4 py-2 text-xs"
                  style={{ borderTop: i === 0 ? "none" : "1px solid #f5f5f5" }}
                >
                  <span className="flex items-center gap-2 font-medium" style={{ color: T.sub }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: row.color }} />
                    {row.label}
                  </span>
                  <span className="font-semibold" style={{ color: T.ink }}>
                    ₹{row.value.toFixed(2)}
                  </span>
                </div>
              ))}
              <div
                className="flex items-center justify-between px-4 py-3 text-sm font-bold"
                style={{ background: "#f9fafb", borderTop: "1px solid #f0f0f0", color: T.ink }}
              >
                <span>Total</span>
               <span>
                  ₹
                  {(
                    saleAmountDetails.cash +
                    saleAmountDetails.phonepe +
                    saleAmountDetails.gpay +
                    saleAmountDetails.paytm +
                    saleAmountDetails.due
                  ).toFixed(2)}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* ROW 2 */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-4">
          <Card className="fu d3 p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <STitle>Ingredient Outstanding</STitle>
              <Search
                value={searchIngredient}
                onChange={(e) => setSearchIngredient(e.target.value)}
                placeholder="Search..."
              />
            </div>
            <DTable
              cols={[
                { label: "#", w: "8%" },
                { label: "Item", w: "34%" },
                { label: "Purchase", right: true, w: "18%" },
                { label: "Issue", right: true, w: "16%" },
                { label: "Closing", right: true, w: "24%" },
              ]}
              rows={filteredIngred.map((item, i) => [
                { label: i + 1, color: T.sub },
                item.item_name,
                { label: item.purchase_qty.toLocaleString(), right: true },
                { label: item.issue_qty.toLocaleString(), right: true },
                {
                  label: item.closing_qty.toLocaleString(),
                  color: item.closing_qty < 0 ? "#dc2626" : T.ink,
                  bold: item.closing_qty < 0,
                  right: true,
                },
              ])}
              emptyMsg="No outstanding ingredients"
              maxH={200}
            />
          </Card>
          <Card className="fu d4 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3
                  className="text-sm font-bold"
                  style={{
                    color: T.ink,
                    fontFamily: "'Plus Jakarta Sans',sans-serif",
                  }}
                >
                  Monthly Sales
                </h3>
                <p className="text-xs mt-0.5" style={{ color: T.sub }}>
                  Last 3 months overview
                </p>
              </div>
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: "#dcfce7", color: "#16a34a" }}
              >
                {new Date().toLocaleString("default", { month: "long" })}
              </span>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={monthlySalesData}
                barSize={22}
                margin={{ top: 4, right: 4, bottom: 0, left: -16 }}
              >
                <defs>
                  <linearGradient id="bSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#16a34a" />
                    <stop offset="100%" stopColor="#bbf7d0" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f5f5f5"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: T.sub, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: T.sub, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                  }
                />
                <Tooltip content={<CTip />} cursor={{ fill: "#f9fafb" }} />
                <Bar
                  dataKey="Sales"
                  name="Sales"
                  fill="url(#bSales)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card className="fu d5 p-5">
            <STitle badge="Top 6" badgeColor="#ea580c">
              Top Items by Revenue
            </STitle>
            {pieData.length > 0 ? (
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <PieChart width={140} height={190}>
                    <Pie
                      data={pieData}
                      cx={65}
                      cy={90}
                      innerRadius={36}
                      outerRadius={58}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {pieData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={PIE_COLORS[i % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CTip />} />
                  </PieChart>
                </div>
                <div className="flex flex-col gap-2 flex-1 min-w-0">
                  {pieData.map((d, i) => (
                    <div key={i} className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded flex-shrink-0"
                        style={{
                          background: PIE_COLORS[i % PIE_COLORS.length],
                        }}
                      />
                      <span
                        className="text-xs truncate"
                        style={{ color: T.ink }}
                      >
                        {d.name}
                      </span>
                      <span
                        className="text-xs ml-auto font-semibold flex-shrink-0"
                        style={{
                          color: T.sub,
                          fontFamily: "'JetBrains Mono',monospace",
                        }}
                      >
                        ₹
                        {d.value >= 1000
                          ? (d.value / 1000).toFixed(1) + "k"
                          : d.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className="flex items-center justify-center h-44 text-xs"
                style={{ color: T.sub }}
              >
                No data yet
              </div>
            )}
          </Card>
        </div>

        {/* ROW 3 */}
        <div className="fu d6">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
              <div>
                <h3
                  className="text-sm font-bold mb-0.5"
                  style={{
                    color: T.ink,
                    fontFamily: "'Plus Jakarta Sans',sans-serif",
                  }}
                >
                  Monthly Financial Overview
                </h3>
                <p className="text-xs" style={{ color: T.sub }}>
                  Sales · Receipts · Payments · Purchase — {lineFrom} to{" "}
                  {lineTo}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "Sales", color: "#16a34a" },
                  { label: "Receipts", color: "#2563eb" },
                  { label: "Payments", color: "#dc2626" },
                  { label: "Purchase", color: "#d97706" },
                ].map(({ label, color }) => (
                  <span
                    key={label}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full"
                    style={{ background: color + "15", color }}
                  >
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ background: color }}
                    />
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart
                data={monthlyAllData}
                margin={{ top: 4, right: 16, bottom: 0, left: -8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f5f5f5"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: T.sub, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: T.sub, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                  }
                />
                <Tooltip content={<CTip />} />
                {[
                  { key: "Sales", color: "#16a34a" },
                  { key: "Receipts", color: "#2563eb" },
                  { key: "Payments", color: "#dc2626" },
                  { key: "Purchase", color: "#d97706" },
                ].map(({ key, color }) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={key}
                    stroke={color}
                    strokeWidth={2.5}
                    dot={
                      monthlyAllData.length > 10
                        ? false
                        : { r: 4, fill: color, strokeWidth: 2, stroke: "#fff" }
                    }
                    activeDot={{ r: 6, strokeWidth: 2, stroke: "#fff" }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4"
              style={{ borderTop: "1px solid #f0f0f0" }}
            >
              {[
                {
                  label: "Total Sales",
                  value: monthlyAllData.reduce((s, m) => s + m.Sales, 0),
                  color: "#16a34a",
                },
                {
                  label: "Total Receipts",
                  value: monthlyAllData.reduce((s, m) => s + m.Receipts, 0),
                  color: "#2563eb",
                },
                {
                  label: "Total Payments",
                  value: monthlyAllData.reduce((s, m) => s + m.Payments, 0),
                  color: "#dc2626",
                },
                {
                  label: "Total Purchase",
                  value: monthlyAllData.reduce((s, m) => s + m.Purchase, 0),
                  color: "#d97706",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl p-4"
                  style={{
                    background: s.color + "08",
                    border: `1px solid ${s.color}20`,
                  }}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ background: s.color }}
                    />
                    <span
                      className="text-xs font-semibold"
                      style={{ color: s.color }}
                    >
                      {s.label}
                    </span>
                  </div>
                  <p
                    className="text-lg font-black"
                    style={{
                      color: T.ink,
                      fontFamily: "'JetBrains Mono',monospace",
                    }}
                  >
                    ₹{Number(s.value).toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: T.sub }}>
                    {lineFrom} – {lineTo}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* TIME SETTINGS MODAL */}
      {showTimeSettings && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{
            background: "rgba(0,0,0,0.25)",
            backdropFilter: "blur(6px)",
          }}
        >
          <div
            className="w-80 bg-white rounded-2xl p-6 shadow-2xl dash-pg"
            style={{ border: "1px solid #e5e7eb" }}
          >
            <h3 className="font-bold text-sm mb-1" style={{ color: T.ink }}>
              Business Hours
            </h3>
            <p className="text-xs mb-5" style={{ color: T.sub }}>
              Sets the default time range for stat cards. Charts are not
              affected.
            </p>
            {[
              { label: "Opening Time", val: startTime, set: setStartTime },
              { label: "Closing Time", val: endTime, set: setEndTime },
            ].map((t) => (
              <div key={t.label} className="mb-4">
                <label
                  className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                  style={{ color: T.sub }}
                >
                  {t.label}
                </label>
                <input
                  type="time"
                  value={t.val}
                  onChange={(e) => t.set(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                  style={{
                    background: "#f9fafb",
                    border: "1px solid #e5e7eb",
                    color: T.ink,
                  }}
                />
              </div>
            ))}
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowTimeSettings(false)}
                className="flex-1 py-2 rounded-xl text-sm font-semibold"
                style={{
                  background: "#f9fafb",
                  border: "1px solid #e5e7eb",
                  color: T.sub,
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  localStorage.setItem("dashboardStart", startTime);
                  localStorage.setItem("dashboardEnd", endTime);
                  applyBusinessTime(startTime, endTime);
                  setShowTimeSettings(false);
                }}
                className="flex-1 py-2 rounded-xl text-sm font-bold text-white"
                style={{ background: T.ink }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default Dashboard;