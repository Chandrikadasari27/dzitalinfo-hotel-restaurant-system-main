kkimport { useEffect, useState } from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CSVLink } from "react-csv";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Select from "react-select";

import {
  FaTable,
  FaSearch,
  FaPrint,
  FaCalendarAlt,
  FaShareAlt,
  FaFileExcel,
  FaFileCsv,
  FaFilePdf,
  FaTimesCircle,
  FaWhatsapp,
} from "react-icons/fa";

import {
  Banknote,
  FileDown,
  FileSpreadsheet,
  FileText,
  PlusCircle,
  Printer,
  Edit,
  XCircle,
  Share2,
  Search,
  X,
} from "lucide-react";

// ✅ Receipt / WhatsApp API settings — set the real values here
const RECEIPT_CLIENT_CODE = "torque_e3_dzitalinfo_restaurant"; // used in the receipt link
const RECEIPT_BASE_URL = "https://dzitalinventory.com/dzitalinfo-restaurant/receipt";
const WHATSAPP_API_CLIENT_CODE = "dzitalinfo_client_code"; // used by the send-sms API
const COMPANY_NAME = "dzitalinfo";
const COMPANY_MOBILE = "8019726260";

function Payments() {
  const { username, branch } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [paymentModes, setPaymentModes] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // ✅ Tracks which transaction's receipt is currently being sent
  const [sendingTxn, setSendingTxn] = useState(null);
  const [sendWhatsappOption, setSendWhatsappOption] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [editTransaction, setEditTransaction] = useState(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTransactionNumber, setDeleteTransactionNumber] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelTransactionNumber, setCancelTransactionNumber] = useState(null);
  const [cancelRemark, setCancelRemark] = useState("");

  const today = new Date().toISOString().split("T")[0];
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);

  const [selectedCustomer, setSelectedCustomer] = useState("all");

  const navigate = useNavigate();

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const ms = String(now.getMilliseconds()).padStart(3, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  const transaction_number = `${yyyy}${mm}${dd}${hh}${min}${ss}${ms}${rand}`;
  const invoice_time = now.toTimeString().split(" ")[0];

  const getTodayDate = () => new Date().toISOString().split("T")[0];
  const getCurrentTime = () => new Date().toTimeString().split(" ")[0];

  const generateTransactionNumber = () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    const ms = String(now.getMilliseconds()).padStart(3, "0");
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${yyyy}${mm}${dd}${hh}${min}${ss}${ms}${rand}`;
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const [formData, setFormData] = useState({
    invoice_date: getTodayDate(),
    invoice_time: invoice_time,
    transaction_number: transaction_number,
    payment_mode: "Cash",
    payment_mode_type: "",
    customer_id: "",
    cash: "",
    online_cash: "",
    remark: "",
    updated_by_name: username,
    branch: branch,
  });

  // ✅ Call API once on page load with today's date
  useEffect(() => {
    fetchPayments(today, today);
  }, []);

  // ✅ Function to fetch payments
  const fetchPayments = async (from = fromDate, to = toDate) => {
    if (!from || !to) {
      setMessage("Please select both From and To dates.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payments&from_date=${from}&to_date=${to}&condition=get_payments_by_dates&customer_id=${selectedCustomer}&branch=${branch}`;
      const response = await fetch(url);
      const text = (await response.text()).trim();
  
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = text ? JSON.parse(text) : [];
      if (Array.isArray(data) && data.length > 0) {
        setPayments(data);
        setMessage("");
      } else {
        setPayments([]);
        setMessage("No payments found ❌");
      }
    } catch (error) {
      console.error("❌ Error fetching payments:", error);
      setPayments([]);
      setMessage("Error loading data ❌");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [branch]);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=accounts&condition=status`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setCustomers(data);
      })
      .catch((err) => console.error("Error fetching customers:", err));
  }, []);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payment_modes&condition=status`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setPaymentModes(data);
      })
      .catch((err) => console.error("Error fetching payment modes:", err));
  }, []);

  useEffect(() => {
    if (formData.payment_mode.toLowerCase() === "cash") {
      setFormData((prev) => ({ ...prev, online_cash: "" }));
    }
  }, [formData.payment_mode]);

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleEdit = async (transaction_number) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payments&condition=get_payments_by_transaction_number&transaction_number=${transaction_number}`,
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const payment = data[0];
        setFormData({
          invoice_date: payment.invoice_date,
          invoice_time: payment.invoice_time,
          transaction_number: payment.transaction_number,
          payment_mode: payment.payment_mode,
          payment_mode_type: payment.payment_mode_type,
          customer_id: payment.customer_id,
          cash: payment.cash,
          online_cash: payment.online_cash,
          remark: payment.remark,
          updated_by_name: username,
          branch: branch,
        });
        setEditMode(true);
        setEditTransaction(payment.transaction_number);
        setSendWhatsappOption(false);
        setShowForm(true);
        setShowForm(true);
      }
    } catch (err) {
      console.error(err);
      setMessage("❌ Error fetching payment for edit");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTransactionNumber) return;
    try {
      setMessage("Deleting...");
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=delete_by_transaction_number&table=transactions_list&transaction_number=${deleteTransactionNumber}`,
        { method: "GET" },
      );
      const result = await response.json();
      if (result?.status === "deleted") {
        setPayments((prev) =>
          prev.filter((p) => p.transaction_number !== deleteTransactionNumber),
        );
        setMessage("✅ Payment deleted successfully!");
      } else {
        setMessage("❌ Failed to delete payment.");
      }
    } catch (error) {
      console.error("Error deleting payment:", error);
      setMessage("❌ Something went wrong.");
    } finally {
      setShowDeleteModal(false);
      setDeleteTransactionNumber(null);
    }
  };

  // ✅ Print link now carries the client_code, same as the receipt URL format
  const handlePrint = (transaction_number) => {
    window.open(
      `/dzitalinfo-restaurant/receipt/${transaction_number}?client_code=${RECEIPT_CLIENT_CODE}`,
      "_blank",
    );
  };

  // ✅ Sends the receipt automatically from the business number via the send-sms API
  //    (no wa.me, no manual sending)
     const sendReceipt = async (mobileRaw, name, txn) => {
    const mobile = String(mobileRaw || "").replace(/\D/g, "").slice(-10);

    if (mobile.length !== 10) {
      alert("⚠️ No valid mobile number found for this customer.");
      return;
    }

    const receiptUrl = `${RECEIPT_BASE_URL}/${txn}?client_code=${RECEIPT_CLIENT_CODE}`;

    const params = new URLSearchParams({
      customer_mobile: mobile,
      customer_name: name || "",
      transaction_number: txn,
      msg_from: "restaurant",
      client_code: WHATSAPP_API_CLIENT_CODE,
      receipt_url: receiptUrl,
      company_name: COMPANY_NAME,
      company_mobile: COMPANY_MOBILE,
      action: "send_reciept",
    });

    const url = `https://dzitalinfo-products.com/whatsapp-sms-api/send-sms?${params.toString()}`;
    setSendingTxn(txn);
    setMessage("Sending receipt on WhatsApp...");

    try {
      const res = await fetch(url);
      const text = await res.text();
      console.log("send-sms status:", res.status, "body:", text);

      let data = null;
      try { data = JSON.parse(text); } catch {}

      const ok = res.ok && data &&
        (data.status === "success" || data.status === true || data.success === true);

      setMessage(ok ? "✅ Receipt sent on WhatsApp!" : `❌ Not sent: ${data?.message || text.slice(0, 80)}`);
    } catch (e) {
      console.error(e);
      setMessage("❌ Failed to send receipt.");
    } finally {
      setSendingTxn(null);
      setTimeout(() => setMessage(""), 6000);
    }
  };

  const handleWhatsAppShare = (p) =>
    sendReceipt(p.customer_mobile, p.customer_name, p.transaction_number);

  // ✅ FIX: Parse cash/online_cash as proper integers before submitting
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(editMode ? "Updating payment..." : "Submitting...");

    try {
      const shouldSendWhatsapp = sendWhatsappOption && !editMode;
      const waTxn = formData.transaction_number;
      const waCustomer = customers.find(
        (c) => String(c.id) === String(formData.customer_id),
      );
      const endpoint = editMode
        ? `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=payment_update&table=transactions_list`
        : `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=payment_submit&table=transactions_list`;

      // ✅ KEY FIX: Convert cash & online_cash to integers to avoid float precision bugs (8000 → 7999)
      const cashInt = parseInt(formData.cash || 0, 10);
      const onlineCashInt = parseInt(formData.online_cash || 0, 10);

      const payload = {
        ...formData,
        cash: cashInt,
        online_cash: onlineCashInt,
        // Recalculate paid_amount on frontend too so API gets the right number
        paid_amount: cashInt + onlineCashInt,
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (result?.status === "success") {
        const txnForReceipt = result.transaction_number || waTxn;

        await fetchPayments();
        setShowForm(false);
        setEditMode(false);
        setEditTransaction(null);
        setSendWhatsappOption(false);
        setFormData({
          invoice_date: getTodayDate(),
          invoice_time: getCurrentTime(),
          transaction_number: generateTransactionNumber(),
          payment_mode: "Cash",
          payment_mode_type: "",
          customer_id: "",
          cash: "",
          online_cash: "",
          remark: "",
          updated_by_name: username,
          branch: branch,
        });

        if (shouldSendWhatsapp) {
          console.log("AUTO SEND:", {
            mobile: waCustomer?.mobile_number,
            name: waCustomer?.account_name,
            txn: txnForReceipt,
            serverReply: result,
          });
          await sendReceipt(waCustomer?.mobile_number, waCustomer?.account_name, txnForReceipt);
        } else {
          setMessage(editMode ? "✅ Payment updated successfully!" : "✅ Payment added successfully!");
          setTimeout(() => setMessage(""), 4000);
        }
      }else {
        setMessage("❌ Failed to save payment.");
      }
    } catch (err) {
      console.error(err);
      setMessage("❌ Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPayments = payments.filter(
    (p) =>
      p.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.transaction_number?.toLowerCase().includes(search.toLowerCase()),
  );

  // Options for the searchable customer FILTER dropdown (top toolbar)
  const customerFilterOptions = [
    { value: "all", label: "All Customers" },
    ...customers.map((c) => ({
      value: String(c.id),
      label: `${c.account_name} (${c.mobile_number})`,
    })),
  ];

  const exportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(filteredPayments);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Payments");
    XLSX.writeFile(workbook, "payments.xlsx");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    const tableColumn = [
      "Invoice Date",
      "Transaction No",
      "Customer",
      "Payment Mode",
      "Cash",
      "Online Cash",
      "Remark",
    ];
    const tableRows = filteredPayments.map((p) => [
      p.invoice_date,
      p.transaction_number,
      p.customer_name,
      p.payment_mode,
      p.cash,
      p.online_cash,
      p.remark || "",
    ]);
    doc.text("Payments Report", 14, 15);
    autoTable(doc, { head: [tableColumn], body: tableRows, startY: 20 });
    doc.save("payments.pdf");
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-white font-medium">Loading payments...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div
        className="p-5 space-y-4"
        style={{ fontFamily: "'Plus Jakarta Sans',sans-serif" }}
      >
        {/* ── HEADER ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "#dcfce7" }}
            >
              <Banknote className="w-5 h-5" style={{ color: "#16a34a" }} />
            </div>
            <div>
              <h1 className="text-xl font-bold" style={{ color: "#fff" }}>
                Payments
              </h1>
              <p className="text-xs" style={{ color: "#94a3b8" }}>
                Manage receipts & debits
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setEditMode(false);
              setEditTransaction(null);
              setFormData({
                invoice_date: getTodayDate(),
                invoice_time: getCurrentTime(),
                transaction_number: generateTransactionNumber(),
                payment_mode: "Cash",
                payment_mode_type: "",
                customer_id: "",
                cash: "",
                online_cash: "",
                remark: "",
                updated_by_name: username,
                branch: branch,
              });
              setShowForm(true);
            }}
            className="flex items-center gap-2 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-all hover:opacity-90 active:scale-95"
            style={{
              background: "linear-gradient(135deg,#16a34a,#15803d)",
              boxShadow: "0 4px 14px #16a34a40",
            }}
          >
            <PlusCircle className="w-4 h-4" /> Generate Payment
          </button>
        </div>

        {/* ── FILTERS CARD ── */}
        <div
          className="bg-white rounded-2xl p-4"
          style={{
            border: "1px solid #e5e7eb",
            boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
          }}
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label
                className="text-xs font-semibold"
                style={{ color: "#6b7280" }}
              >
                FROM DATE
              </label>
              <div
                className="flex items-center gap-2 border rounded-lg px-3 py-2"
                style={{ borderColor: "#e5e7eb" }}
              >
                <FaCalendarAlt style={{ color: "#9ca3af", fontSize: 12 }} />
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="text-sm outline-none text-gray-800 bg-transparent"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label
                className="text-xs font-semibold"
                style={{ color: "#6b7280" }}
              >
                TO DATE
              </label>
              <div
                className="flex items-center gap-2 border rounded-lg px-3 py-2"
                style={{ borderColor: "#e5e7eb" }}
              >
                <FaCalendarAlt style={{ color: "#9ca3af", fontSize: 12 }} />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="text-sm outline-none text-gray-800 bg-transparent"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1 flex-1 min-w-[220px]">
              <label
                className="text-xs font-semibold"
                style={{ color: "#6b7280" }}
              >
                CUSTOMER
              </label>
              {/* ✅ Searchable customer filter dropdown */}
              <Select
                options={customerFilterOptions}
                value={
                  customerFilterOptions.find(
                    (opt) => opt.value === String(selectedCustomer),
                  ) || customerFilterOptions[0]
                }
                onChange={(selected) =>
                  setSelectedCustomer(selected ? selected.value : "all")
                }
                placeholder="Search customer..."
                isClearable={false}
                styles={{
                  control: (base) => ({
                    ...base,
                    minHeight: "42px",
                    borderRadius: "8px",
                    borderColor: "#e5e7eb",
                    boxShadow: "none",
                    fontSize: "0.875rem",
                  }),
                  menu: (base) => ({
                    ...base,
                    zIndex: 9999,
                  }),
                  option: (base, state) => ({
                    ...base,
                    backgroundColor: state.isFocused ? "#2563eb" : "#ffffff",
                    color: state.isFocused ? "#ffffff" : "#111827",
                  }),
                }}
              />
            </div>
            <button
              onClick={() => fetchPayments(fromDate, toDate)}
              className="flex items-center gap-2 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition hover:opacity-90"
              style={{
                background: "#2563eb",
                boxShadow: "0 2px 8px #2563eb30",
              }}
            >
              <Search className="w-4 h-4" /> Fetch
            </button>
          </div>
        </div>

        {/* ── TOTALS ROW ── */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className="rounded-2xl p-4 flex items-center gap-3"
            style={{ background: "#dcfce7", border: "1.5px solid #16a34a22" }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "#16a34a22" }}
            >
              <Banknote className="w-5 h-5" style={{ color: "#16a34a" }} />
            </div>
            <div>
              <p
                className="text-xs font-bold tracking-widest uppercase"
                style={{ color: "#16a34a" }}
              >
                Total Credit
              </p>
              <p
                className="text-xl font-black"
                style={{
                  color: "#14532d",
                  fontFamily: "'JetBrains Mono',monospace",
                }}
              >
                ₹
                {filteredPayments
                  .filter((p) => p.payment_mode_type === "credit")
                  .reduce((s, p) => s + Number(p.paid_amount), 0)
                  .toLocaleString("en-IN")}
              </p>
            </div>
          </div>
          <div
            className="rounded-2xl p-4 flex items-center gap-3"
            style={{ background: "#fee2e2", border: "1.5px solid #dc262622" }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "#dc262622" }}
            >
              <Banknote className="w-5 h-5" style={{ color: "#dc2626" }} />
            </div>
            <div>
              <p
                className="text-xs font-bold tracking-widest uppercase"
                style={{ color: "#dc2626" }}
              >
                Total Debit
              </p>
              <p
                className="text-xl font-black"
                style={{
                  color: "#7f1d1d",
                  fontFamily: "'JetBrains Mono',monospace",
                }}
              >
                ₹
                {filteredPayments
                  .filter((p) => p.payment_mode_type === "debit")
                  .reduce((s, p) => s + Number(p.paid_amount), 0)
                  .toLocaleString("en-IN")}
              </p>
            </div>
          </div>
        </div>

        {/* ── TABLE CARD ── */}
        <div
          className="bg-white rounded-2xl overflow-hidden"
          style={{
            border: "1px solid #e5e7eb",
            boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
          }}
        >
          {/* Table toolbar */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            style={{ borderBottom: "1px solid #f0f0f0" }}
          >
            <div
              className="flex items-center gap-2 border rounded-xl px-3 py-2 bg-gray-50"
              style={{ borderColor: "#e5e7eb" }}
            >
              <Search className="w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search customer or transaction..."
                className="text-sm outline-none bg-transparent text-gray-700 w-56"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {message && (
              <span
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${message.includes("✅") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
              >
                {message}
              </span>
            )}
            <div className="flex gap-2">
              <button
                onClick={exportExcel}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-white transition hover:opacity-90"
                style={{ background: "#16a34a" }}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
              </button>
              <CSVLink
                data={filteredPayments}
                filename={"payments.csv"}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-white transition hover:opacity-90"
                style={{ background: "#2563eb" }}
              >
                <FileText className="w-3.5 h-3.5" /> CSV
              </CSVLink>
              <button
                onClick={exportPDF}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-white transition hover:opacity-90"
                style={{ background: "#dc2626" }}
              >
                <FileDown className="w-3.5 h-3.5" /> PDF
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr
                  style={{
                    background: "#f9fafb",
                    borderBottom: "1px solid #f0f0f0",
                  }}
                >
                  {[
                    "Date",
                    "Amount",
                    "Transaction No",
                    "Customer",
                    "Mode",
                    "Remarks",
                    "Actions",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-xs font-bold tracking-widest uppercase"
                      style={{ color: "#9ca3af" }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredPayments.length > 0 ? (
                  filteredPayments.map((p, i) => {
                    const isCancelled = Number(p.cancel_status) === 1;
                    const isAdminUser =
                      username?.toLowerCase() === "super admin" ||
                      username?.toLowerCase() === "admin";
                    const isCredit = p.payment_mode_type === "credit";
                    const isDebit = p.payment_mode_type === "debit";
                    return (
                      <tr
                        key={i}
                        className="transition-colors hover:bg-gray-50"
                        style={{
                          borderBottom: "1px solid #f9fafb",
                          background: isCancelled ? "#fef2f2" : "white",
                          opacity: isCancelled ? 0.7 : 1,
                        }}
                      >
                        <td className="px-4 py-3">
                          <span
                            className="text-sm font-medium"
                            style={{ color: "#111827" }}
                          >
                            {formatDate(p.invoice_date)}
                          </span>
                          <p className="text-xs" style={{ color: "#9ca3af" }}>
                            {p.invoice_time}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-bold ${isCredit ? "bg-green-50 text-green-700" : isDebit ? "bg-red-50 text-red-700" : "bg-gray-50 text-gray-600"}`}
                            >
                              {isCredit ? "Cr" : isDebit ? "Dr" : "—"}
                            </span>
                            <span
                              className="text-sm font-black"
                              style={{
                                color: isCredit
                                  ? "#16a34a"
                                  : isDebit
                                    ? "#dc2626"
                                    : "#374151",
                                fontFamily: "'JetBrains Mono',monospace",
                              }}
                            >
                              ₹{Number(p.paid_amount).toLocaleString("en-IN")}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-mono"
                            style={{ color: "#6b7280" }}
                          >
                            {p.transaction_number}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-sm font-semibold"
                            style={{ color: "#111827" }}
                          >
                            {p.customer_name}
                          </span>
                          {p.customer_mobile && (
                            <p className="text-xs mt-0.5">
                              <a
                                href={`tel:${p.customer_mobile}`}
                                className="hover:underline"
                                style={{ color: "#2563eb" }}
                              >
                                {p.customer_mobile}
                              </a>
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-semibold px-2 py-1 rounded-lg"
                            style={{ background: "#f1f5f9", color: "#475569" }}
                          >
                            {p.payment_mode}
                          </span>
                        </td>
                        <td className="px-4 py-3 max-w-[160px]">
                          {p.remark && (
                            <span
                              className="text-xs"
                              style={{
                                color: isCancelled ? "#dc2626" : "#6b7280",
                              }}
                            >
                              {isCancelled ? `❌ ${p.remark}` : p.remark}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handlePrint(p.transaction_number)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center transition hover:scale-110"
                              style={{ background: "#eff6ff" }}
                              title="Print"
                            >
                              <Printer
                                className="w-4 h-4"
                                style={{ color: "#2563eb" }}
                              />
                            </button>
                            {!isCancelled && (
                              <>
                                <button
                                  onClick={() =>
                                    handleEdit(p.transaction_number)
                                  }
                                  className="w-8 h-8 rounded-lg flex items-center justify-center transition hover:scale-110"
                                  style={{ background: "#fff7ed" }}
                                  title="Edit"
                                >
                                  <Edit
                                    className="w-4 h-4"
                                    style={{ color: "#ea580c" }}
                                  />
                                </button>
                                {isAdminUser && (
                                  <button
                                    onClick={() => {
                                      setCancelTransactionNumber(
                                        p.transaction_number,
                                      );
                                      setCancelRemark("");
                                      setShowCancelModal(true);
                                    }}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center transition hover:scale-110"
                                    style={{ background: "#fef2f2" }}
                                    title="Cancel"
                                  >
                                    <XCircle
                                      className="w-4 h-4"
                                      style={{ color: "#dc2626" }}
                                    />
                                  </button>
                                )}
                              </>
                            )}
                            {/* ✅ Auto-send receipt on WhatsApp via API (disabled while sending) */}
                            <button
                              onClick={() => handleWhatsAppShare(p)}
                              disabled={sendingTxn === p.transaction_number}
                              className="w-8 h-8 rounded-lg flex items-center justify-center transition hover:scale-110 disabled:opacity-50"
                              style={{ background: "#f0fdf4" }}
                              title="Send receipt on WhatsApp"
                            >
                            <FaWhatsapp className="w-4 h-4" style={{ color: "#16a34a" }} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Banknote
                          className="w-10 h-10"
                          style={{ color: "#d1d5db" }}
                        />
                        <p
                          className="text-sm font-medium"
                          style={{ color: "#9ca3af" }}
                        >
                          No payments found
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Table footer count */}
          {filteredPayments.length > 0 && (
            <div
              className="px-4 py-2.5 flex justify-between items-center"
              style={{ borderTop: "1px solid #f0f0f0", background: "#f9fafb" }}
            >
              <span className="text-xs" style={{ color: "#9ca3af" }}>
                Showing{" "}
                <strong style={{ color: "#374151" }}>
                  {filteredPayments.length}
                </strong>{" "}
                record{filteredPayments.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}
        </div>

        {/* ── CANCEL MODAL ── */}
        {showCancelModal && (
          <div
            className="fixed inset-0 flex items-center justify-center z-50"
            style={{
              background: "rgba(0,0,0,0.4)",
              backdropFilter: "blur(4px)",
            }}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 mx-4"
              style={{ border: "1px solid #fee2e2" }}
            >
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: "#fef2f2" }}
                >
                  <XCircle className="w-5 h-5" style={{ color: "#dc2626" }} />
                </div>
                <div>
                  <h2
                    className="text-base font-bold"
                    style={{ color: "#111827" }}
                  >
                    Cancel Payment
                  </h2>
                  <p className="text-xs" style={{ color: "#6b7280" }}>
                    This action cannot be undone
                  </p>
                </div>
              </div>
              <label
                className="block text-xs font-bold tracking-widest uppercase mb-2"
                style={{ color: "#6b7280" }}
              >
                Reason <span style={{ color: "#dc2626" }}>*</span>
              </label>
              <textarea
                value={cancelRemark}
                onChange={(e) => setCancelRemark(e.target.value)}
                placeholder="Enter reason for cancellation..."
                className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-red-300 resize-none"
                style={{ borderColor: "#fca5a5" }}
                rows={3}
              />
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition hover:bg-gray-200"
                  style={{ background: "#f3f4f6", color: "#374151" }}
                >
                  Close
                </button>
                <button
                  onClick={async () => {
                    if (!cancelRemark.trim()) {
                      alert("⚠️ Please enter a remark before cancelling.");
                      return;
                    }
                    try {
                      setMessage("Cancelling...");
                      const response = await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=set_cancel_payment&table=transactions_list`,
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            transaction_number: cancelTransactionNumber,
                            remark: cancelRemark,
                            updated_by_name: username,
                          }),
                        },
                      );
                      const result = await response.json();
                      if (result?.status === "success") {
                        setMessage("✅ Payment cancelled successfully!");
                        await fetchPayments();
                      } else {
                        setMessage("❌ Failed to cancel payment.");
                      }
                    } catch (error) {
                      setMessage("❌ Something went wrong.");
                    } finally {
                      setShowCancelModal(false);
                      setCancelTransactionNumber(null);
                      setCancelRemark("");
                    }
                  }}
                  disabled={!cancelRemark.trim()}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition"
                  style={{
                    background: cancelRemark.trim() ? "#dc2626" : "#d1d5db",
                    cursor: cancelRemark.trim() ? "pointer" : "not-allowed",
                  }}
                >
                  Confirm Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── PAYMENT FORM MODAL ── */}
        {showForm && (
          <div
            className="fixed inset-0 flex items-center justify-center z-50 py-6"
            style={{
              background: "rgba(0,0,0,0.4)",
              backdropFilter: "blur(4px)",
            }}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-y-auto"
              style={{ maxHeight: "90vh", border: "1px solid #e5e7eb" }}
            >
              {/* Modal header */}
              <div
                className="flex items-center justify-between px-6 py-4"
                style={{ borderBottom: "1px solid #f0f0f0" }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ background: editMode ? "#fff7ed" : "#dcfce7" }}
                  >
                    <Banknote
                      className="w-4 h-4"
                      style={{ color: editMode ? "#ea580c" : "#16a34a" }}
                    />
                  </div>
                  <h2
                    className="text-base font-bold"
                    style={{ color: "#111827" }}
                  >
                    {editMode ? "Update Payment" : "New Payment"}
                  </h2>
                </div>
                <button
                  onClick={() => setShowForm(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition"
                >
                  <X className="w-4 h-4 text-gray-500" />
                </button>
              </div>

              {/* Modal body */}
              <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
                {[
                  {
                    label: "Invoice Date",
                    field: (
                      <input
                        type="date"
                        autoFocus
                        name="invoice_date"
                        value={formData.invoice_date}
                        onChange={handleChange}
                        className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-300"
                        style={{ borderColor: "#e5e7eb" }}
                        required
                      />
                    ),
                  },
                  {
                    label: "Customer",
                    field: (
                      <Select
                        options={customers.map((c) => ({
                          value: c.id,
                          label: `${c.account_name} (${c.mobile_number})`,
                        }))}
                        value={
                          customers
                            .map((c) => ({
                              value: c.id,
                              label: `${c.account_name} (${c.mobile_number})`,
                            }))
                            .find(
                              (opt) =>
                                String(opt.value) ===
                                String(formData.customer_id),
                            ) || null
                        }
                        onChange={(selected) =>
                          setFormData((prev) => ({
                            ...prev,
                            customer_id: selected ? selected.value : "",
                          }))
                        }
                        placeholder="Search Customer..."
                        isClearable
                        styles={{
                          control: (base) => ({
                            ...base,
                            minHeight: "42px",
                            borderRadius: "12px",
                            borderColor: "#e8e5eb",
                            boxShadow: "none",
                          }),
                          menu: (base) => ({
                            ...base,
                            zIndex: 9999,
                          }),
                          option: (base, state) => ({
                            ...base,
                            backgroundColor: state.isFocused
                              ? "#2563eb"
                              : "#ffffff",
                            color: state.isFocused ? "#ffffff" : "#111827",
                          }),
                        }}
                      />
                    ),
                  },
                  {
                    label: "Payment Type",
                    field: (
                      <select
                        name="payment_mode_type"
                        value={formData.payment_mode_type}
                        onChange={handleChange}
                        className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-300 bg-white"
                        style={{ borderColor: "#e5e7eb" }}
                        required
                      >
                        <option value="">Select Type</option>
                        <option value="credit">Credit (Income)</option>
                        <option value="debit">Debit (Expense)</option>
                      </select>
                    ),
                  },
                  {
                    label: "Cash (₹)",
                    field: (
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        name="cash"
                        placeholder="0"
                        value={formData.cash}
                        onChange={(e) => {
                          if (/^[0-9]*$/.test(e.target.value)) handleChange(e);
                        }}
                        className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-300"
                        style={{ borderColor: "#e5e7eb" }}
                        required
                      />
                    ),
                  },
                  {
                    label: "Payment Mode",
                    field: (
                      <select
                        name="payment_mode"
                        value={formData.payment_mode}
                        onChange={handleChange}
                        className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-300 bg-white"
                        style={{ borderColor: "#e5e7eb" }}
                        required
                      >
                        {paymentModes.length > 0 ? (
                          paymentModes.map((m) => (
                            <option key={m.id} value={m.name}>
                              {m.name}
                            </option>
                          ))
                        ) : (
                          <option>Loading...</option>
                        )}
                      </select>
                    ),
                  },
                ].map(({ label, field }) => (
                  <div key={label}>
                    <label
                      className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                      style={{ color: "#6b7280" }}
                    >
                      {label}
                    </label>
                    {field}
                  </div>
                ))}

                {formData.payment_mode.toLowerCase() !== "cash" &&
                  formData.payment_mode !== "" && (
                    <div>
                      <label
                        className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                        style={{ color: "#6b7280" }}
                      >
                        Online Cash
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        name="online_cash"
                        value={formData.online_cash}
                        onChange={(e) => {
                          if (/^[0-9]*$/.test(e.target.value)) handleChange(e);
                        }}
                        placeholder="0"
                        className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-300"
                        style={{ borderColor: "#e5e7eb" }}
                        required
                      />
                    </div>
                  )}

                <div>
                  <label
                    className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                    style={{ color: "#6b7280" }}
                  >
                    Total Paid (₹)
                  </label>
                  <div
                    className="border rounded-xl px-3 py-2.5 text-sm font-black"
                    style={{
                      background: "#f9fafb",
                      borderColor: "#e5e7eb",
                      color: "#111827",
                      fontFamily: "'JetBrains Mono',monospace",
                    }}
                  >
                    ₹
                    {(
                      parseInt(formData.cash || 0, 10) +
                      parseInt(formData.online_cash || 0, 10)
                    ).toLocaleString("en-IN")}
                  </div>
                </div>

                                {!editMode && (
                  <div
                    className="flex items-center gap-2 border rounded-xl px-3 py-2.5"
                    style={{ background: "#f9fafb", borderColor: "#e5e7eb" }}
                  >
                    <input
                      type="checkbox"
                      id="sendWhatsappCheckbox"
                      checked={sendWhatsappOption}
                      onChange={(e) => setSendWhatsappOption(e.target.checked)}
                      className="w-4 h-4 cursor-pointer"
                    />
                    <label
                      htmlFor="sendWhatsappCheckbox"
                      className="text-xs font-semibold text-gray-800 cursor-pointer flex items-center gap-1.5"
                    >
                      <FaWhatsapp style={{ color: "#16a34a" }} /> Send receipt on WhatsApp after payment
                    </label>
                  </div>
                )}

                <div>
                  <label
                    className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                    style={{ color: "#6b7280" }}
                  >
                    Remarks
                  </label>
                  <textarea
                    name="remark"
                    value={formData.remark}
                    onChange={handleChange}
                    placeholder="Optional notes..."
                    rows={2}
                    className="w-full border rounded-xl px-3 py-2.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-300 resize-none"
                    style={{ borderColor: "#e5e7eb" }}
                    required
                  />
                </div>

                {message && (
                  <p
                    className={`text-xs text-center font-semibold px-3 py-2 rounded-lg ${message.includes("✅") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
                  >
                    {message}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition hover:bg-gray-200"
                    style={{ background: "#f3f4f6", color: "#374151" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition hover:opacity-90"
                    style={{
                      background: submitting
                        ? "#d1d5db"
                        : editMode
                          ? "linear-gradient(135deg,#ea580c,#c2410c)"
                          : "linear-gradient(135deg,#16a34a,#15803d)",
                      boxShadow: submitting
                        ? "none"
                        : editMode
                          ? "0 4px 14px #ea580c40"
                          : "0 4px 14px #16a34a40",
                    }}
                  >
                    {submitting
                      ? editMode
                        ? "Updating..."
                        : "Submitting..."
                      : editMode
                        ? "Update Payment"
                        : "Submit Payment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Payments;