import React, { useState, useEffect, useMemo } from "react";
import { useHref } from "react-router-dom";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";
import { useAuth } from "../context/AuthContext";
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
  FaSms,
} from "react-icons/fa";

import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function Sales() {
  const [sales, setSales] = useState([]);
  const [searchText, setSearchText] = useState("");
  const { loginType: rawLoginType, branch, username, clientCode } = useAuth();
  const loginType = Number(rawLoginType || 0);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("My Restaurant");
  const [companyDetails, setCompanyDetails] = useState(null);
  const [data, setData] = useState([]);
  const [salesTotalPermission, setSalesTotalPermission] = useState(0);

  // modal states
  const [showModal, setShowModal] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelMessage, setCancelMessage] = useState("");
  const [cancelRemark, setCancelRemark] = useState("");
  const [modalType, setModalType] = useState("");
  
  const [activeLogins, setActiveLogins] = useState([]);
  const [selectedLogin, setSelectedLogin] = useState("");

  // includes the app base path from index.js (works on local, live and Codespaces)
  const billBase = useHref("/bill-print");
  const [reprintModal, setReprintModal] = useState(false);
  const [reprintReason, setReprintReason] = useState("");
  const [selectedSale, setSelectedSale] = useState(null);

  // SMS Popup Modal State
  const [smsModal, setSmsModal] = useState({
    show: false,
    loading: false,
    responseObj: null,
  });

  const [branchDetails, setBranchDetails] = useState(null); // store branch details

  const openCancelModal = (transaction_number) => {
    setSelectedTxn(transaction_number);
    setCancelMessage("");
    setCancelRemark("");
    setModalType("cancel");
    setShowModal(true);
  };

  // Fetch Branch Details
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setBranchDetails(data[0]);
        }
      })
      .catch((err) => console.error("Error fetching branch details:", err));
  }, [branch]);

  // GST condition check
  const gstEnabled = branchDetails?.gst_bill === "Yes";

  const confirmCancel = async () => {
    if (!selectedTxn) return;
    if (!cancelRemark.trim()) {
      setCancelMessage("Remark is required to cancel the bill.");
      return;
    }
    setCancelLoading(true);
    setCancelMessage("");
    try {
      const cancelUrl = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=set_cancel_bill&transaction_number=${selectedTxn}&remark=${encodeURIComponent(
        cancelRemark
      )}`;
      const res = await fetch(cancelUrl);
      const result = await res.json();
      if (result.status === "ok") {
        setCancelMessage("Bill cancelled successfully");
        fetchSales(fromDate, toDate);
        setShowModal(false);
      } else {
        setCancelMessage("Failed to cancel bill");
      }
    } catch (error) {
      console.error("Cancel error:", error);
      setCancelMessage("Error cancelling bill");
    }
    setCancelLoading(false);
  };
  
  useEffect(() => {
    const fetchActiveLogins = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=logins&condition=status`
        );
        const data = await res.json();
        
        if (Array.isArray(data)) {
          const loginNames = data
            .filter((l) => String(l.login_status) === "1")
            .map((l) => l.login_name);

          setActiveLogins(loginNames);

          const currentLogin = data.find(
            (l) =>
              l.login_name?.trim().toLowerCase() ===
              username?.trim().toLowerCase()
          );

          if (currentLogin) {
            setSalesTotalPermission(
              Number(currentLogin.sales_total_permission)
            );
          }
        }
      } catch (err) {
        console.error("Login fetch error", err);
      }
    };

    fetchActiveLogins();
  }, [username]);

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=company&transac=get`
        );
        const result = await response.json();
        if (result.status === "ok" && result.data.length > 0) {
          setCompanyName(result.data[0].company_name);
          setCompanyDetails(result.data[0]);
        }
      } catch (err) {
        console.error("Error fetching company:", err);
      }
    };
    fetchCompany();
  }, []);

  // Handler to send SMS
  const handleSendSms = async (sale) => {
    const mobile = sale.mobile;
    const name = sale.name || "Customer";
    const txnNumber = sale.transaction_number;
    const activeClientCode = clientCode || localStorage.getItem("clientCode") || "";
    const compName = companyName || "Restaurant";
    const compMobile = companyDetails?.mobile_number || branchDetails?.mobile || "8019726260";

    if (!mobile) {
      alert("Customer mobile number is missing for this transaction.");
      return;
    }

    setSmsModal({ show: true, loading: true, responseObj: null });

    try {
      const smsUrl = `https://dzitalinfo-products.com/whatsapp-sms-api/send-sms?customer_mobile=${encodeURIComponent(
        mobile
      )}&customer_name=${encodeURIComponent(
        name
      )}&transaction_number=${encodeURIComponent(
        txnNumber
      )}&msg_from=restaurant&client_code=${encodeURIComponent(
        activeClientCode
      )}&company_name=${encodeURIComponent(
        compName
      )}&company_mobile=${encodeURIComponent(
        compMobile
      )}&action=send_invoice`;

      const res = await fetch(smsUrl);
      const jsonRes = await res.json();

      setSmsModal({
        show: true,
        loading: false,
        responseObj: jsonRes,
      });
    } catch (err) {
      console.error("SMS API Error:", err);
      setSmsModal({
        show: true,
        loading: false,
        responseObj: { status: "error", message: "Network error or failed to send SMS." },
      });
    }
  };

  const formatDateYMD = (date) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const formatDateDMY = (date) => {
    const d = new Date(date);
    return `${String(d.getDate()).padStart(2, "0")}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}-${d.getFullYear()}`;
  };

  const fetchSales = async (from = fromDate, to = toDate) => {
    if (!from || !to) return;
    setLoading(true);
    try {
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_billing_details_by_dates_all&from_date=${from}&to_date=${to}&condition=branch&branch=${branch}`;
      const response = await fetch(url);
      const data = await response.json();

      if (!Array.isArray(data)) {
        console.error("Invalid data received from API", data);
        setSales([]);
        setLoading(false);
        return;
      }

      const formattedData = data.map((item, index) => ({
        sno: index + 1,
        invoice_date: item.invoice_date ? formatDateDMY(item.invoice_date) : "",
        invoice_time: item.invoice_time || "",
        transaction_number: item.transaction_number || "",
        name: item.customer_name || "",
        mobile: item.customer_mobile || "",
        table: item.table_name || "",
        room: item.room || "",
        updated_by_name: item.updated_by_name || "",
        taxable: parseFloat(item.invoice_taxable) || 0,
        tax: parseFloat(item.invoice_tax_amt) || 0,
        subtotal: parseFloat(item.subtotal) || 0,
        discount: parseFloat(item.invoice_disc_amt) || 0,
        voucher: parseFloat(item.coupon_discount) || 0,
        additional: parseFloat(item.invoice_additional_charges) || 0,
        roundoff: parseFloat(item.adjust_amount) || 0,
        invoice: parseFloat(item.invoice_value) || 0,
        payment_mode: item.payment_mode || "",
        online_mode: item.online_mode || "",
        online_cash: parseFloat(item.online_cash) || 0,
        cash: parseFloat(item.cash) || 0,
        cancel_status: Number(item.cancel_status) || 0,
        remark: item.remark || "",
      }));

      setSales(formattedData);
      setData(formattedData);
    } catch (error) {
      console.error("Error fetching sales data:", error);
      setSales([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    const today = formatDateYMD(new Date());
    setFromDate(today);
    setToDate(today);
    fetchSales(today, today);
  }, []);

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchSearch =
        sale.name.toLowerCase().includes(searchText.toLowerCase()) ||
        sale.mobile.includes(searchText) ||
        sale.table.toLowerCase().includes(searchText.toLowerCase());

      const matchLogin =
        !selectedLogin ||
        sale.updated_by_name?.trim().toLowerCase() ===
          selectedLogin.trim().toLowerCase();

      return matchSearch && matchLogin;
    });
  }, [sales, searchText, selectedLogin]);

  const totals = useMemo(() => {
    return filteredSales.reduce(
      (acc, curr) => {
        const target = curr.cancel_status === 1 ? acc.cancel : acc.active;
        target.subtotal += curr.subtotal;
        target.discount += curr.discount;
        target.voucher += curr.voucher;
        target.additional += curr.additional;
        target.roundoff += curr.roundoff;
        target.invoice += curr.invoice;
        target.taxable += curr.taxable;
        target.tax += curr.tax;
        const mode = (curr.payment_mode || "").trim().toLowerCase();
        const cashAmt = curr.cash || 0;
        const onlineAmt = curr.online_cash || 0;

        target.cash += cashAmt;

        if (onlineAmt > 0) {
          if (mode === "phonepe") {
            target.phonepe += onlineAmt;
          } else if (mode === "paytm") {
            target.paytm += onlineAmt;
          } else if (mode === "gpay" || mode === "google pay") {
            target.gpay += onlineAmt;
          } else {
            target.cash += onlineAmt;
          }
        }
        return acc;
      },
      {
        active: {
          subtotal: 0,
          discount: 0,
          voucher: 0,
          additional: 0,
          roundoff: 0,
          invoice: 0,
          taxable: 0,
          tax: 0,
          cash: 0,
          phonepe: 0,
          gpay: 0,
          paytm: 0,
        },
        cancel: {
          subtotal: 0,
          discount: 0,
          voucher: 0,
          additional: 0,
          roundoff: 0,
          invoice: 0,
          taxable: 0,
          tax: 0,
        },
      }
    );
  }, [filteredSales]);

  const columns = useMemo(() => {
    const baseColumns = [
      { Header: "S.No", accessor: "sno" },
      {
        Header: "Date & Time",
        accessor: "invoice_date",
        Cell: ({ row }) => (
          <div>
            <div>{row.original.invoice_date}</div>
            <div className="text-xs text-gray-500">{row.original.invoice_time}</div>
          </div>
        ),
      },
      {
        Header: "Customer",
        accessor: "name",
        Cell: ({ row }) => (
          <div>
            <div>{row.original.name}</div>
            <div className="text-xs text-gray-500">{row.original.transaction_number}</div>
          </div>
        ),
      },
      { Header: "Mobile", accessor: "mobile" },
      {
        Header: "Table",
        accessor: "table",
        Cell: ({ row }) => (
          <div>
            <div>{row.original.table}</div>
            {row.original.room && (
              <div className="text-xs font-semibold text-blue-800">Room {row.original.room}</div>
            )}
            <div className="text-xs text-gray-500">By: {row.original.updated_by_name}</div>
          </div>
        ),
      },
    ];

    if (gstEnabled) {
      baseColumns.push(
        { Header: "Taxable Value", accessor: "taxable" },
        { Header: "Tax Amount", accessor: "tax" }
      );
    }

    baseColumns.push(
      { Header: "Subtotal", accessor: "subtotal" },
      { Header: "Discount", accessor: "discount" },
      { Header: "Voucher", accessor: "voucher" },
      { Header: "Additional Charges", accessor: "additional" },
      { Header: "Roundoff", accessor: "roundoff" },
      { Header: "Invoice Value", accessor: "invoice" },
      { Header: "Payment Mode", accessor: "payment_mode" },
      {
        Header: "Remark",
        accessor: "remark",
        Cell: ({ row }) =>
          row.original.cancel_status === 1
            ? `Bill Cancelled - ${row.original.remark}`
            : "",
      },
      {
        Header: "Actions",
        Cell: ({ row }) => (
          <div className="flex gap-1 flex-wrap text-sm">
            <button
              onClick={() => {
                setSelectedSale(row.original);
                setReprintReason("");
                setReprintModal(true);
              }}
              className="bg-gray-800 hover:bg-gray-900 text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-2xs"
            >
              <FaPrint /> Re-Print
            </button>
            <button
              onClick={() => {
                const shareUrl = `${window.location.origin}${billBase}/${row.original.transaction_number}${clientCode ? `?client_code=${encodeURIComponent(clientCode)}` : ""}`;
                if (row.original.mobile) {
                  const waUrl = `https://wa.me/${row.original.mobile}?text=Here%20is%20your%20bill:%20${encodeURIComponent(
                    shareUrl
                  )}`;
                  window.open(waUrl, "_blank");
                } else {
                  navigator.clipboard.writeText(shareUrl);
                  alert("Bill link copied to clipboard!");
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-2xs"
            >
              <FaShareAlt /> Share
            </button>

            {/* Send SMS Button */}
            <button
              onClick={() => handleSendSms(row.original)}
              className="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-2xs"
            >
              <FaSms /> SMS
            </button>

            {(loginType === 1 || loginType === 2) && row.original.cancel_status !== 1 && (
              <button
                onClick={() => openCancelModal(row.original.transaction_number)}
                className="bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-2xs"
              >
                <FaTimesCircle /> Cancel
              </button>
            )}
          </div>
        ),
      }
    );

    return baseColumns;
  }, [gstEnabled, loginType, clientCode]);

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    page,
    prepareRow,
    nextPage,
    previousPage,
    canNextPage,
    canPreviousPage,
    pageOptions,
    state: { pageIndex },
    setGlobalFilter,
  } = useTable(
    { columns, data: filteredSales, initialState: { pageIndex: 0, pageSize: 5 } },
    useGlobalFilter,
    useSortBy,
    usePagination
  );

  useEffect(() => {
    setGlobalFilter(searchText || undefined);
  }, [searchText, setGlobalFilter]);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredSales);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sales");
    XLSX.writeFile(wb, "Sales_Report.xlsx");
  };

  const exportCSV = () => {
    const ws = XLSX.utils.json_to_sheet(filteredSales);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, "Sales_Report.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Sales Table", 20, 10);

    autoTable(doc, {
      head: [columns.filter((c) => c.accessor).map((c) => c.Header)],
      body: data.map((row) => columns.filter((c) => c.accessor).map((c) => row[c.accessor])),
      startY: 20,
    });

    doc.save("Sales_Report.pdf");
  };

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-900 text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded-xl shadow-xl text-gray-900 border border-gray-200 font-medium">
              Fetching data...
            </div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-3 flex items-center text-blue-900">
          <FaTable className="mr-2" /> Sales Report
        </h2>

        {/* Filters */}
        <div className="flex flex-wrap mb-3 items-center gap-2 text-sm bg-white p-3 rounded-xl shadow-xs border border-gray-200">
          <div className="flex items-center gap-1 text-gray-700 font-medium text-xs">
            <FaCalendarAlt className="text-blue-600" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900"
            />
          </div>

          <div className="flex items-center gap-1 text-gray-700 font-medium text-xs">
            <FaCalendarAlt className="text-blue-600" />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900"
            />
          </div>
          <select
            value={selectedLogin}
            onChange={(e) => setSelectedLogin(e.target.value)}
            className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs"
          >
            <option value="">All Staff</option>
            {activeLogins.map((login) => (
              <option key={login} value={login}>
                {login}
              </option>
            ))}
          </select>
          <button
            onClick={() => fetchSales(fromDate, toDate)}
            className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            Fetch Data
          </button>

          <div className="flex items-center gap-1 ml-auto">
            <FaSearch className="text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Export Buttons */}
          <button
            onClick={exportExcel}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-sm transition-colors"
          >
            <FaFileExcel /> Excel
          </button>
          <button
            onClick={exportCSV}
            className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-sm transition-colors"
          >
            <FaFileCsv /> CSV
          </button>
          <button
            onClick={exportPDF}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold shadow-sm transition-colors"
          >
            <FaFilePdf /> PDF
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto text-sm bg-white rounded-xl shadow-sm border border-gray-200">
          <table
            {...getTableProps()}
            className="min-w-full border-collapse text-xs text-left"
          >
            <thead className="bg-blue-50 text-blue-900 border-b border-gray-200 text-xs">
              {headerGroups.map((headerGroup) => (
                <tr {...headerGroup.getHeaderGroupProps()}>
                  {headerGroup.headers.map((column) => (
                    <th
                      {...column.getHeaderProps(column.getSortByToggleProps())}
                      className="border-b border-gray-200 px-3 py-2.5 font-bold cursor-pointer select-none text-blue-900"
                    >
                      {column.render("Header")}
                      <span>
                        {column.isSorted
                          ? column.isSortedDesc
                            ? " 🔽"
                            : " 🔼"
                          : ""}
                      </span>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>

            <tbody {...getTableBodyProps()} className="divide-y divide-gray-200">
              {page.map((row) => {
                prepareRow(row);
                return (
                  <tr {...row.getRowProps()} className="text-xs">
                    {row.cells.map((cell) => (
                      <td
                        {...cell.getCellProps()}
                        className={`border-b border-gray-200 px-3 py-2.5 text-xs ${
                          Number(row.original.cancel_status) === 1
                            ? "bg-red-100 text-red-900 font-semibold"
                            : "bg-white hover:bg-blue-50/50 text-gray-800"
                        }`}
                      >
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-4 text-gray-700 text-xs font-semibold">
          <button
            onClick={() => previousPage()}
            disabled={!canPreviousPage}
            className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-gray-700 disabled:opacity-40 hover:bg-gray-50 shadow-xs"
          >
            Previous
          </button>
          <span className="text-xs font-semibold text-gray-700">
            Page {pageIndex + 1} of {pageOptions.length || 1}
          </span>
          <button
            onClick={() => nextPage()}
            disabled={!canNextPage}
            className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-gray-700 disabled:opacity-40 hover:bg-gray-50 shadow-xs"
          >
            Next
          </button>
        </div>

        {/* Totals */}
        {salesTotalPermission === 1 && (
          <div className="mt-4 p-4 border border-gray-200 rounded-xl bg-white shadow-sm text-gray-900 text-xs">
            <h3 className="font-bold mb-3 text-sm text-blue-900 border-b border-gray-200 pb-2">Totals:</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <h4 className="font-bold text-emerald-900 mb-2">Active Bills</h4>
                {gstEnabled && <p className="font-medium text-emerald-800">Taxable Value: ₹{totals.active.taxable.toFixed(2)}</p>}
                {gstEnabled && <p className="font-medium text-emerald-800">Tax Value: ₹{totals.active.tax.toFixed(2)}</p>}
                <p className="font-medium text-emerald-800">Subtotal: ₹{totals.active.subtotal.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">Discount: ₹{totals.active.discount.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">Voucher: ₹{totals.active.voucher.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">Additional Charges: ₹{totals.active.additional.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">Roundoff: ₹{totals.active.roundoff.toFixed(2)}</p>
                <p className="font-bold text-emerald-950 mt-1">Invoice Value: ₹{totals.active.invoice.toFixed(2)}</p>
                <p className="font-medium text-emerald-800 mt-2">Cash: ₹{totals.active.cash.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">PhonePe: ₹{totals.active.phonepe.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">GPay: ₹{totals.active.gpay.toFixed(2)}</p>
                <p className="font-medium text-emerald-800">Paytm: ₹{totals.active.paytm.toFixed(2)}</p>
              </div>
              
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                <h4 className="font-bold text-red-900 mb-2">Cancelled Bills</h4>
                {gstEnabled && <p className="font-medium text-red-800">Taxable Value: ₹{totals.cancel.taxable.toFixed(2)}</p>}
                {gstEnabled && <p className="font-medium text-red-800">Tax Value: ₹{totals.cancel.tax.toFixed(2)}</p>}
                <p className="font-medium text-red-800">Subtotal: ₹{totals.cancel.subtotal.toFixed(2)}</p>
                <p className="font-medium text-red-800">Discount: ₹{totals.cancel.discount.toFixed(2)}</p>
                <p className="font-medium text-red-800">Voucher: ₹{totals.cancel.voucher.toFixed(2)}</p>
                <p className="font-medium text-red-800">Additional Charges: ₹{totals.cancel.additional.toFixed(2)}</p>
                <p className="font-medium text-red-800">Roundoff: ₹{totals.cancel.roundoff.toFixed(2)}</p>
                <p className="font-bold text-red-950 mt-1">Invoice Value: ₹{totals.cancel.invoice.toFixed(2)}</p>
              </div>
            </div>
          </div>
        )}

        {/* SMS Response Popup Modal */}
        {smsModal.show && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 text-gray-900">
              <h3 className="text-lg font-bold mb-3 text-blue-900">SMS Gateway Response</h3>
              {smsModal.loading ? (
                <p className="py-6 text-center text-gray-500 font-medium">Sending SMS, please wait...</p>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs space-y-1">
                    <p><strong className="text-gray-700">Status:</strong> <span className={smsModal.responseObj?.status === "success" ? "text-green-600 font-bold" : "text-red-600 font-bold"}>{smsModal.responseObj?.status || "Unknown"}</span></p>
                    <div>
                      <strong className="text-gray-700">Raw Response:</strong>
                      <pre className="mt-1 p-2 bg-gray-100 rounded text-[11px] overflow-x-auto whitespace-pre-wrap text-gray-800 font-mono">
                        {JSON.stringify(smsModal.responseObj, null, 2)}
                      </pre>
                    </div>
                  </div>
                  <button
                    onClick={() => setSmsModal({ show: false, loading: false, responseObj: null })}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors mt-2"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Cancel Modal */}
        {showModal && modalType === "cancel" && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white p-6 rounded-2xl shadow-2xl w-96 border border-gray-200 text-gray-900">
              <h2 className="text-lg font-bold mb-2 text-blue-900">Cancel Bill</h2>
              <p className="text-xs text-gray-600 mb-3 font-medium">Transaction No: {selectedTxn}</p>
              <textarea
                rows={4}
                placeholder="Enter cancel remark..."
                value={cancelRemark}
                onChange={(e) => setCancelRemark(e.target.value)}
                className="w-full border border-gray-300 bg-gray-50 rounded-lg p-2.5 text-xs text-gray-900 focus:outline-none focus:border-blue-500 font-medium"
              />
              {cancelMessage && (
                <p className="text-red-600 mt-1.5 text-xs font-semibold">{cancelMessage}</p>
              )}
              <div className="flex justify-end gap-2.5 mt-4">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmCancel}
                  disabled={cancelLoading}
                  className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                >
                  {cancelLoading ? "Cancelling..." : "Confirm"}
                </button>
              </div>
            </div>
          </div>
        )}

        {reprintModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-96 text-gray-900 border border-gray-200">
              <h3 className="text-lg font-bold mb-3 text-blue-900">Reprint Bill</h3>

              <textarea
                className="w-full border border-gray-300 bg-gray-50 rounded-lg p-2.5 h-24 text-xs text-gray-900 focus:outline-none focus:border-blue-500 font-medium"
                rows={4}
                placeholder="Enter reprint reason..."
                value={reprintReason}
                onChange={(e) => setReprintReason(e.target.value)}
              />

              <div className="flex justify-end gap-2.5 mt-4">
                <button
                  onClick={() => setReprintModal(false)}
                  className="px-3.5 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>

                <button
                  onClick={async () => {
                    if (!reprintReason.trim()) {
                      alert("Please enter reprint reason");
                      return;
                    }

                    try {
                      await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_reprint_log`,
                        {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                          },
                          body: JSON.stringify({
                            reprint_user: username,
                            remark: reprintReason,
                            items: [
                              {
                                table_name: selectedSale.table,
                                kot_id: selectedSale.transaction_number,
                                item_name: "Sales Bill",
                                quantity: 1,
                                tax: selectedSale.tax,
                                price: selectedSale.invoice,
                                subtotal: selectedSale.invoice,
                              },
                            ],
                          }),
                        }
                      );

                      window.open(
                        `${billBase}/${selectedSale.transaction_number}${clientCode ? `?client_code=${encodeURIComponent(clientCode)}` : ""}`,
                        "_blank"
                      );

                      setReprintModal(false);
                    } catch (err) {
                      console.error(err);
                      alert("Failed to save log.");
                    }
                  }}
                  className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                >
                  Print
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Sales;
