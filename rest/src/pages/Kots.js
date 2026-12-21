import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { API_BASE, UPLOADS_BASE, PRINT_DIRECTLY } from "../api/config";
import Layout from "../components/Layout";
import { useTable, useGlobalFilter, useSortBy, usePagination } from "react-table";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useAuth } from "../context/AuthContext";
import {
  FaTable,
  FaSearch,
  FaFileExcel,
  FaFileCsv,
  FaFilePdf,
  FaCalendarAlt,
  FaPrint,
  FaWifi,
} from "react-icons/fa";

// helper to convert YYYY-MM-DD -> DD-MM-YYYY
function formatDMY(isoDate) {
  if (!isoDate) return "-";
  const [y, m, d] = isoDate.split("-");
  return `${d}-${m}-${y}`;
}

function Kots() {
  const { username, branch, loginType, clientCode } = useAuth();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [courses, setCourses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedGroup, setSelectedGroup] = useState("all");

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;

  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [searchText, setSearchText] = useState("");
  
  const [kotStatusFilter, setKotStatusFilter] = useState("all");

  // ✅ Updated By/User filter
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState("all");

  const currentUser = users.find((u) => u.login_name === username);

  const canReprint =
    Number(loginType) === 1 || Number(currentUser?.reprint) === 1;

  const [approveModal, setApproveModal] = useState({
    show: false,
    kotId: null,
  });

  const [reprintModal, setReprintModal] = useState(false);
  const [reprintReason, setReprintReason] = useState("");
  const [selectedOrderRef, setSelectedOrderRef] = useState("");
  const [selectedRawId, setSelectedRawId] = useState(null);
  const [printType, setPrintType] = useState("kot");

  const statusMap = {
    1: "Placed",
    2: "Accepted",
    3: "Ready",
    4: "Served",
    5: "Cancel",
  };
  const statusColors = {
    Placed: "bg-yellow-500",
    Accepted: "bg-green-500",
    Ready: "bg-blue-500",
    Served: "bg-green-500",
    Cancel: "bg-red-500",
  };

  const calcProcessingTime = (placed, served) => {
    if (!placed || !served) return "-";
    const start = new Date(`1970-01-01T${placed}`);
    const end = new Date(`1970-01-01T${served}`);
    const diff = end - start;
    if (isNaN(diff) || diff < 0) return "-";
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${m}m ${s}s`;
  };

  // Fetch Courses & Groups for dropdowns
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=courses`
        );
        const result = await res.json();
        setCourses(Array.isArray(result) ? result : []);
      } catch (e) {
        console.error("Error fetching courses:", e);
      }
    };

    const fetchGroups = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=groups`
        );
        const result = await res.json();
        setGroups(Array.isArray(result) ? result : []);
      } catch (e) {
        console.error("Error fetching groups:", e);
      }
    };

    fetchCourses();
    fetchGroups();
  }, []);
  
  // Track branch settings
  const [branchInfo, setBranchInfo] = useState(null);

  useEffect(() => {
    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`
        );
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setBranchInfo(data[0]);
        }
      } catch (e) {
        console.error("Error fetching branch info:", e);
      }
    };
    if (branch) fetchBranchInfo();
  }, [branch]);

  // 🌐 WiFi KOT Print Handler
  const handleWifiKotPrint = async (order_ref) => {
    const activeClientCode = clientCode || localStorage.getItem("clientCode");
    if (!branchInfo?.printer_ip) {
      alert("Printer IP is not configured for this branch.");
      return;
    }
    try {
      const printUrl = `${PRINT_DIRECTLY}?order_ref=${order_ref}&client_code=${activeClientCode}&printer_ip=${branchInfo.printer_ip}`;
      const printWindow = window.open(printUrl, "_blank");
      setTimeout(() => {
        try { printWindow.close(); } catch {}
      }, 2000);
    } catch (error) {
      console.error("WiFi KOT Print Error:", error);
    }
  };

  // 🌐 WiFi Single Item Print Handler
  const handleWifiItemPrint = async (rawId) => {
    const activeClientCode = clientCode || localStorage.getItem("clientCode");
    if (!branchInfo?.printer_ip) {
      alert("Printer IP is not configured for this branch.");
      return;
    }
    try {
      const printUrl = `${PRINT_DIRECTLY}?kot_id=${rawId}&client_code=${activeClientCode}&printer_ip=${branchInfo.printer_ip}`;
      const printWindow = window.open(printUrl, "_blank");
      setTimeout(() => {
        try { printWindow.close(); } catch {}
      }, 2000);
    } catch (error) {
      console.error("WiFi Item Print Error:", error);
    }
  };

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=logins`
    )
      .then((res) => res.json())
      .then((result) => {
        if (Array.isArray(result)) {
          setUsers(result);
        }
      })
      .catch((err) => console.error("Error fetching users:", err));
  }, []);

  const fetchKots = async (from = fromDate, to = toDate) => {
    if (!from || !to) return;
    setLoading(true);
    try {
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_date_wise_kots_by_admin` +
      `&from_date=${from}&to_date=${to}` +
      `&condition=branch&branch=${encodeURIComponent(branch)}` +
      `&course_name=${encodeURIComponent(selectedCourse)}` +
      `&group_name=${encodeURIComponent(selectedGroup)}`;
      const res = await fetch(url);
      const result = await res.json();
      const rows = Array.isArray(result) ? result : result?.data || [];

      let formatted = rows.map((item, idx) => ({
        sno: idx + 1,
        kot_date: formatDMY(item.kot_date),
        table_name: item.table_name,
        is_self_order: Number(item.is_self_order) === 1,
        customer_name: item.customer_name || "",
        mobile: item.mobile || "",
        course_name: item.course_name || "-",
        group_name: item.group_name || "-",
        item_name: item.item_name,
        item_qty: item.item_qty,
        total_amount: parseFloat(item.total_amount || 0),
        kot_running_status: statusMap[item.kot_running_status] || "Unknown",
        kot_cancel_by: item.kot_cancel_by || "-",
        remark_prod: item.remark_prod || "",
        cancel_approval_status: item.cancel_approval_status,
        raw_id: item.id,
        initiated: item.kot_time,
        received: item.recieved_time,
        ready: item.ready_time,
        delivered: item.delivered_time,
        processing_time: calcProcessingTime(item.kot_time, item.delivered_time),
        order_ref: item.order_ref,
        updated_by_name:
          item.kot_updated_by_name ||
          item.updated_by_name ||
          item.updated_by ||
          item.created_by_name ||
          "-",
      }));

      if (selectedCourse !== "all") {
        formatted = formatted.filter(
          (r) => r.course_name.toLowerCase() === selectedCourse.toLowerCase()
        );
      }
      if (selectedGroup !== "all") {
        formatted = formatted.filter(
          (r) => r.group_name.toLowerCase() === selectedGroup.toLowerCase()
        );
      }

      setData(formatted);
      setLastUpdated(new Date().toLocaleTimeString());
      setLoading(false);
    } catch (e) {
      console.error("Fetch error:", e);
      setData([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchKots(todayStr, todayStr);
  }, [branch]);
  
  const confirmApprove = async () => {
    if (!approveModal.kotId) return;

    try {
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status_admin_approval&id=${approveModal.kotId}&username=${encodeURIComponent(username)}`;
      const res = await fetch(url);
      const result = await res.json();

      if (result.status === "success" || result.status === "updated") {
        fetchKots();
      } else {
        alert("Error: " + result.message);
      }
    } catch (err) {
      console.error("Approval error:", err);
    }

    setApproveModal({ show: false, kotId: null });
  };

  const cancelApprove = () => {
    setApproveModal({ show: false, kotId: null });
  };

  const filteredData = useMemo(() => {
    let tempData = data.filter(
      (row) =>
        row.table_name.toLowerCase().includes(searchText.toLowerCase()) ||
        row.customer_name.toLowerCase().includes(searchText.toLowerCase()) ||
        String(row.mobile).includes(searchText) ||
        row.item_name.toLowerCase().includes(searchText.toLowerCase()) ||
        row.course_name.toLowerCase().includes(searchText.toLowerCase()) ||
        row.group_name.toLowerCase().includes(searchText.toLowerCase())
    );

    if (kotStatusFilter === "cancel") {
      tempData = tempData.filter((r) => r.kot_running_status === "Cancel");
    }

    if (selectedUser !== "all") {
      tempData = tempData.filter(
        (r) =>
          String(r.updated_by_name).toLowerCase() ===
          String(selectedUser).toLowerCase()
      );
    }

    return tempData;
  }, [data, searchText, kotStatusFilter, selectedUser]);

  const totalCancel = filteredData
    .filter((r) => r.kot_running_status === "Cancel")
    .reduce((sum, r) => sum + r.total_amount, 0);

  const totalNonCancel = filteredData
    .filter((r) => r.kot_running_status !== "Cancel")
    .reduce((sum, r) => sum + r.total_amount, 0);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DayKots");
    XLSX.writeFile(wb, "DayKots.xlsx");
  };

  const exportCSV = () => {
    const csv = [
      [
        "SNo", "Date", "Table", "Origin", "Group", "Item", "Qty", "Amount", "Status", "Placed", "Accepted", "Ready", "Served", "Processing Time",
      ],
      ...filteredData.map((r) => [
        r.sno, r.kot_date, r.table_name, r.kot_cancel_by, r.course_name, r.group_name, r.item_name, r.item_qty, r.total_amount, r.kot_running_status, r.initiated, r.received, r.ready, r.delivered, r.processing_time,
      ]),
    ]
      .map((r) => r.join(","))
      .join("\n");
    saveAs(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "DayKots.csv");
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Day KOT Report", 105, 15, { align: "center" });
    doc.text(`From: ${formatDMY(fromDate)}  To: ${formatDMY(toDate)}`, 105, 22, {
      align: "center",
    });
    autoTable(doc, {
      head: [
        [
          "SNo", "Date", "Table", "Origin", "Group", "Item", "Qty", "Amount", "Status", "Placed", "Accepted", "Ready", "Served", "Processing Time",
        ],
      ],
      body: filteredData.map((r) => [
        r.sno, r.kot_date, r.table_name, r.course_name, r.group_name, r.item_name, r.item_qty, r.total_amount, r.kot_running_status, r.initiated, r.received, r.ready, r.delivered, r.processing_time,
      ]),
      startY: 30,
    });
    doc.save("DayKots.pdf");
  };

  const printKotByOrderRef = async (order_ref) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${order_ref}`
      );
      const result = await res.json();

      if (!Array.isArray(result) || result.length === 0) {
        alert("No KOT details found.");
        return;
      }

      const tableName = result[0].table_name || "-";
      const kotDate = result[0].kot_date || "-";
      const kotTime = result[0].kot_time || "-";

      const kotItems = result
        .map((i) => {
          const isCancelled =
            i.kot_running_status === "5" ||
            i.kot_running_status === "Cancel";

          return `
            <tr style="${
              isCancelled
                ? "background: rgba(255,0,0,0.2); text-decoration: line-through;"
                : ""
            }">
              <td>${i.item_qty}</td>
              <td>
                <div><b>${i.item_name}</b></div>
                ${
                  i.remark_prod
                    ? `<div style="font-size:14px; color:#000; font-weight:bold; margin-top:2px;">Remark: ${i.remark_prod}</div>`
                    : ""
                }
              </td>
            </tr>
          `;
        })
        .join("");         

      const srRes = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${order_ref}`
      );
      const srData = await srRes.json();
      const daySrNo = srData?.[0]?.day_srno || "—";

      const printContent = `
        <html>
        <head>
          <title>KOT - ${tableName}</title>
          <style>
            body { font-family: monospace; width: 300px; padding: 10px; color: #000; }
            .circle {
                width: 40px;
                height: 40px;
                border: 2px solid #000;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 18px;
                margin: 0 auto 10px auto;
                font-weight: bold;
            }
            h2, h3 { text-align: center; margin: 0; padding: 0; }
            .header { margin-bottom: 10px; text-align: center; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            td { padding: 4px 2px; font-size: 20px; font-weight: bold; }
          </style>
        </head>
        <body>
        <div class="circle">${daySrNo}</div>
          <div class="header">
            <h2>KOT Reprint ${result.some(i => i.kot_running_status === "5" || i.kot_running_status === "Cancel") ? '- CANCELLED' : ''}</h2>
            <h3>Table: ${tableName}</h3>
          </div>
          <div>${kotDate} ${kotTime}</div>
          <table>${kotItems}</table>
          <script>
            window.onload = () => { 
              window.print(); 
              setTimeout(() => window.close(), 2000); 
            };
          </script>
        </body>
        </html>
      `;

      const w = window.open("", "_blank");
      w.document.write(printContent);
      w.document.close();
    } catch (e) {
      console.error("Print error", e);
    }
  };

  const printSingleItemById = async (rawId) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_id&id=${rawId}`
      );
      const result = await res.json();

      if (!Array.isArray(result) || result.length === 0) {
        alert("No KOT item details found.");
        return;
      }

      const item = result[0];
      const tableName = item.table_name || "-";
      const kotDate = item.kot_date || "-";
      const kotTime = item.kot_time || "-";
      const daySrNo = item.day_srno || "—";
      
      const isCancelled = item.kot_running_status === "5" || item.kot_running_status === "Cancel";

      const printContent = `
        <html>
        <head>
          <title>Single Item Print - ${tableName}</title>
          <style>
            body { font-family: monospace; width: 300px; padding: 10px; color: #000; }
            .circle {
                width: 40px;
                height: 40px;
                border: 2px solid #000;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 18px;
                margin: 0 auto 10px auto;
                font-weight: bold;
            }
            h2, h3 { text-align: center; margin: 0; padding: 0; }
            .header { margin-bottom: 10px; text-align: center; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            td { padding: 4px 2px; font-size: 20px; font-weight: bold; }
          </style>
        </head>
        <body>
        <div class="circle">${daySrNo}</div>
          <div class="header">
            <h2>Item Print ${isCancelled ? '- CANCELLED' : ''}</h2>
            <h3>Table: ${tableName}</h3>
          </div>
          <div>${kotDate} ${kotTime}</div>
          <table>
            <tr style="${isCancelled ? "background: rgba(255,0,0,0.2); text-decoration: line-through;" : ""}">
              <td>${item.item_qty}</td>
              <td>
                <div><b>${item.item_name}</b></div>
                ${item.remark_prod ? `<div style="font-size:14px; color:#000; font-weight:bold; margin-top:2px;">Remark: ${item.remark_prod}</div>` : ""}
              </td>
            </tr>
          </table>
          <script>
            window.onload = () => { 
              window.print(); 
              setTimeout(() => window.close(), 2000); 
            };
          </script>
        </body>
        </html>
      `;

      const w = window.open("", "_blank");
      w.document.write(printContent);
      w.document.close();
    } catch (e) {
      console.error("Single item print error", e);
    }
  };

  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: "sno" },
      { Header: "Date", accessor: "kot_date" },
      { Header: "Table", accessor: "table_name" },
      {
        Header: "Customer",
        accessor: "customer_name",
        Cell: ({ row }) => {
            const r = row.original;
            if (!r.is_self_order) return "-";
            return (
            <div>
                <div className="font-semibold">{r.customer_name || "-"}</div>
                <div className="text-[11px] text-gray-600">{r.mobile || "-"}</div>
            </div>
            );
        },
        },
      { Header: "Origin", accessor: "course_name" },
      { Header: "Group", accessor: "group_name" },
      { Header: "Item", accessor: "item_name" },
      { Header: "Qty", accessor: "item_qty" },
      { Header: "Amount", accessor: "total_amount" },
      {
        Header: "Status",
        accessor: "kot_running_status",
        Cell: ({ row }) => {
          const status = row.original.kot_running_status;
          const remark = row.original.remark_prod;
          const cancelApproval = row.original.cancel_approval_status;
          const kotId = row.original.raw_id;

          return (
            <div>
              <span
                className={`px-2 py-1 text-xs rounded text-white ${
                  statusColors[status] || "bg-gray-500"
                }`}
              >
                {status}
              </span>
              {remark && (
                <div className="text-xs text-red-600 mt-1 italic font-medium">{remark}</div>
              )}
              {status === "Cancel" && cancelApproval == 1 && (loginType == 1 || loginType == 2) && (
                <button
                  onClick={() => setApproveModal({ show: true, kotId })}
                  className="mt-2 px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 shadow-xs"
                >
                  Accept
                </button>
              )}
            </div>
          );
        },
      },
      { Header: "Cancelled By", accessor: "kot_cancel_by" },
      { Header: "Placed", accessor: "initiated" },
      { Header: "Accepted", accessor: "received" },
      { Header: "Ready", accessor: "ready" },
      { Header: "Served", accessor: "delivered" },
      { Header: "Processing Time", accessor: "processing_time" },
      {
        Header: "Actions",
        accessor: "raw_id",
        Cell: ({ row }) => {
          const orderRef = row.original.order_ref;
          const rawId = row.original.raw_id;
          const isWifiEnabled = branchInfo?.wifi_print === "1";

          return canReprint ? (
            <div className="flex flex-wrap gap-1">
              {/* Standard KOT Print */}
              <button
                onClick={() => {
                  setSelectedOrderRef(orderRef);
                  setPrintType("kot");
                  setReprintReason("");
                  setReprintModal(true);
                }}
                className="px-2 py-1 text-xs bg-purple-600 hover:bg-purple-700 text-white rounded flex items-center gap-1 font-medium shadow-2xs"
                title="Print entire KOT order via Browser"
              >
                <FaPrint /> KOT Print
              </button>

              {/* Standard Item Print */}
              <button
                onClick={() => {
                  setSelectedRawId(rawId);
                  setPrintType("item");
                  setReprintReason("");
                  setReprintModal(true);
                }}
                className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-1 font-medium shadow-2xs"
                title="Print single item via Browser"
              >
                <FaPrint /> Item Print
              </button>

              {/* WiFi Print Options (Appears ONLY if branch wifi_print is "1") */}
              {isWifiEnabled && (
                <>
                  <button
                    onClick={() => handleWifiKotPrint(orderRef)}
                    className="px-2 py-1 text-xs bg-green-700 hover:bg-green-800 text-white rounded flex items-center gap-1 font-medium shadow-2xs"
                    title="Print full KOT via WiFi network printer"
                  >
                    <FaWifi /> WiFi KOT
                  </button>

                  <button
                    onClick={() => handleWifiItemPrint(rawId)}
                    className="px-2 py-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded flex items-center gap-1 font-medium shadow-2xs"
                    title="Print single item via WiFi network printer"
                  >
                    <FaWifi /> WiFi Item
                  </button>
                </>
              )}
            </div>
          ) : null;
        },
      },
    ],
    [canReprint, branchInfo]
  );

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
    { columns, data: filteredData, initialState: { pageSize: 10 } },
    useGlobalFilter,
    useSortBy,
    usePagination
  );

  useEffect(() => {
    setGlobalFilter(searchText || undefined);
  }, [searchText, setGlobalFilter]);

  return (
    <Layout>
      <div className="p-4 bg-gray-100 min-h-screen text-gray-900 text-sm">
        {loading && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded-xl shadow-xl text-gray-900 border border-gray-200 font-medium">
              Loading...
            </div>
          </div>
        )}

        <h2 className="text-xl font-bold mb-3 flex items-center text-blue-900">
          <FaTable className="mr-2" />  KOT Report{" "}
          <span className="text-xs font-normal text-gray-500 ml-2">{lastUpdated && `(Last updated: ${lastUpdated})`}</span>
        </h2>

        {/* Filters + Buttons */}
        <div className="flex flex-wrap gap-2 mb-3 items-center bg-white p-3 rounded-xl shadow-xs border border-gray-200">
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
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs"
          >
            <option value="all">All Origins</option>
            {courses.map((c) => (
              <option key={c.item_name} value={c.item_name}>
                {c.item_name}
              </option>
            ))}
          </select>

          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs"
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g.item_name} value={g.item_name}>
                {g.item_name}
              </option>
            ))}
          </select>

          <select
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
            className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs"
          >
            <option value="all">All Users</option>
            {users.map((u) => (
              <option key={u.id} value={u.login_name}>
                {u.login_name}
              </option>
            ))}
          </select>

          <select
            value={kotStatusFilter}
            onChange={(e) => setKotStatusFilter(e.target.value)}
            className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs"
          >
            <option value="all">All KOTs</option>
            <option value="cancel">Only Cancelled</option>
          </select>

          <button
            onClick={() => fetchKots()}
            className="bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-lg text-white text-xs font-semibold shadow-sm transition-colors"
          >
            Fetch Data
          </button>

          <div className="flex items-center gap-1 ml-auto">
            <FaSearch className="text-gray-400" />
            <input
              type="text"
              placeholder="Search Table / Item / Origin / Group"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="border border-gray-300 bg-gray-50 rounded p-1.5 text-gray-900 text-xs focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            onClick={exportExcel}
            className="bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs text-white font-semibold shadow-sm transition-colors"
          >
            <FaFileExcel /> Excel
          </button>
          <button
            onClick={exportCSV}
            className="bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs text-white font-semibold shadow-sm transition-colors"
          >
            <FaFileCsv /> CSV
          </button>
          <button
            onClick={exportPDF}
            className="bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs text-white font-semibold shadow-sm transition-colors"
          >
            <FaFilePdf /> PDF
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto bg-white rounded-xl shadow-sm border border-gray-200">
          <table
            {...getTableProps()}
            className="min-w-full border-collapse text-xs text-left"
          >
            <thead className="bg-blue-50 text-blue-900 border-b border-gray-200">
              {headerGroups.map((hg) => (
                <tr {...hg.getHeaderGroupProps()}>
                  {hg.headers.map((col) => (
                    <th
                      {...col.getHeaderProps(col.getSortByToggleProps())}
                      className="border-b border-gray-200 px-3 py-2.5 font-bold cursor-pointer select-none"
                    >
                      {col.render("Header")}
                      {col.isSorted
                        ? col.isSortedDesc
                          ? " 🔽"
                          : " 🔼"
                        : ""}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody {...getTableBodyProps()} className="divide-y divide-gray-200">
              {page.map((row) => {
                prepareRow(row);
                return (
                  <tr
                    {...row.getRowProps()}
                    className="hover:bg-blue-50/50 bg-white transition-colors"
                  >
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="border-b border-gray-200 px-3 py-2.5 text-gray-800">
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-4 text-right font-bold text-gray-800 bg-white p-3 rounded-xl shadow-xs border border-gray-200 max-w-sm ml-auto space-y-1">
          <div className="text-red-600">Cancelled Total: ₹{totalCancel.toFixed(2)}</div>
          <div className="text-green-700">Non-Cancelled Total: ₹{totalNonCancel.toFixed(2)}</div>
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
          <span>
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

        {approveModal.show && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white text-gray-900 p-6 rounded-2xl shadow-2xl w-80 border border-gray-200 text-center">
              <h2 className="text-lg font-bold mb-2 text-blue-900">Confirm Approval</h2>
              <p className="mb-5 text-xs font-medium text-gray-600">
                Are you sure you want to approve this cancelled KOT?
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  className="px-3.5 py-1.5 text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors"
                  onClick={cancelApprove}
                >
                  No
                </button>
                <button
                  className="px-3.5 py-1.5 text-xs bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold shadow-xs transition-colors"
                  onClick={confirmApprove}
                >
                  Yes, Approve
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {reprintModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-96 text-gray-900 border border-gray-200">
            <h2 className="text-lg font-bold mb-3 text-blue-900">
              Enter Reprint Reason ({printType === "kot" ? "KOT Print" : "Item Print"})
            </h2>

            <textarea
              value={reprintReason}
              onChange={(e) => setReprintReason(e.target.value)}
              placeholder="Enter reason..."
              className="w-full border border-gray-300 bg-gray-50 rounded-lg p-2.5 h-24 text-xs text-gray-900 focus:outline-none focus:border-blue-500"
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
                    if (printType === "kot") {
                      const res = await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${selectedOrderRef}`
                      );
                      const items = await res.json();

                      await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_reprint_log`,
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            reprint_user: username,
                            remark: reprintReason,
                            items: items.map((item) => ({
                              table_name: item.table_name,
                              kot_id: item.id,
                              item_name: item.item_name,
                              quantity: item.item_qty,
                              tax: item.item_tax,
                              price: item.item_price,
                              subtotal: item.total_amount,
                            })),
                          }),
                        }
                      );

                      printKotByOrderRef(selectedOrderRef);
                    } else {
                      const res = await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_id&id=${selectedRawId}`
                      );
                      const items = await res.json();
                      const item = items[0] || {};

                      await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_reprint_log`,
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            reprint_user: username,
                            remark: reprintReason,
                            items: [{
                              table_name: item.table_name,
                              kot_id: item.id,
                              item_name: item.item_name,
                              quantity: item.item_qty,
                              tax: item.item_tax,
                              price: item.item_price,
                              subtotal: item.total_amount,
                            }],
                          }),
                        }
                      );

                      printSingleItemById(selectedRawId);
                    }

                    setReprintModal(false);
                  } catch (err) {
                    console.error(err);
                    alert("Failed to save reprint log.");
                  }
                }}
                className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
              >
                Proceed Print
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default Kots;