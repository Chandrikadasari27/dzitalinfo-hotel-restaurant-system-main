import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { API_BASE, UPLOADS_BASE, PRINT_DIRECTLY } from "../api/config";
import Layout from "../components/Layout";
import { useTable, useGlobalFilter, useSortBy } from "react-table";
import { useAuth } from "../context/AuthContext";
import { useLocation } from "react-router-dom";

// keep this identical to ONLINE_ORDER_SERVICE_TYPES in Orders.js

// const ONLINE_ORDER_SERVICE_TYPES = ["zomato", "swiggy", "take away"];

const ONLINE_ORDER_SERVICE_TYPES = ["zomato", "swiggy", "take away", "self order"];

const normSvc = (v) => String(v || "").replace(/\s+/g, "").toLowerCase();
const ONLINE_SET = ONLINE_ORDER_SERVICE_TYPES.map(normSvc);

function KotsByLogins() {
  const { username, branch, loginType, clientCode } = useAuth();
  const location = useLocation();
  const isOnlineView = location.state?.kotFilter === "online";

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedKot, setSelectedKot] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [branchInfo, setBranchInfo] = useState({ name: "", address: "", wifi_print: "0", printer_ip: "" });
  const audioRef = useRef(null);

  /* 🔵 KOT VIEW FILTER — Offline / Online / All */
  const [kotFilter, setKotFilter] = useState(isOnlineView ? "online" : "offline");

  /* 🔵 TRANSFER TABLE */
  const [activeTables, setActiveTables] = useState([]);
  const [directKotCancel, setDirectKotCancel] = useState("0");
  const [transferModal, setTransferModal] = useState({
    show: false,
    kot: null,
  });
  const [newTable, setNewTable] = useState("");

  /* 🔵 CANCEL & PRINT CHOICE MODAL STATES */
  const [printChoiceModal, setPrintChoiceModal] = useState(false);
  const [pendingCancelKotId, setPendingCancelKotId] = useState(null);
  const [pendingOrderRef, setPendingOrderRef] = useState(null);

  /* 🔵 ACCEPT → PRINT NEEDED (YES/NO) MODAL STATE */
  const [printNeededModal, setPrintNeededModal] = useState(false);
  const [pendingAcceptKot, setPendingAcceptKot] = useState(null);

  // 🔹 Fetch branch details & wifi settings
  useEffect(() => {
    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`
        );
        const result = await res.json();
        if (Array.isArray(result) && result.length > 0) {
          setBranchInfo({
            name: result[0].name || "",
            address: result[0].address || "",
            wifi_print: result[0].wifi_print || "0",
            printer_ip: result[0].printer_ip || "",
          });
        }
      } catch (err) {
        console.error("Error fetching branch details:", err);
      }
    };
    if (branch) fetchBranchInfo();
  }, [branch]);

  useEffect(() => {
    const fetchUserPermission = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=logins`
        );
        const result = await res.json();
        const currentUser = result.find((u) => u.login_name === username);
        if (currentUser) {
          setDirectKotCancel(String(currentUser.kot_cancel_directly || "0"));
        }
      } catch (err) {
        console.error("Error fetching user permissions:", err);
      }
    };
    fetchUserPermission();
  }, [username]);

  /* 🔵 TRANSFER TABLE — FETCH ACTIVE TABLES */
  useEffect(() => {
    const fetchActiveTables = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_active_table&condition=get_status_active_tables&branch=${branch}`
        );
        const result = await res.json();
        if (Array.isArray(result)) {
          setActiveTables(result);
        }
      } catch (err) {
        console.error("Error fetching active tables:", err);
      }
    };
    fetchActiveTables();
  }, [branch]);

  const baseStatusMap = useMemo(
    () => ({
      1: "Order Placed",
      2: "Order Accepted",
      3: "Food Ready",
      4: "Served",
      5: "Waiting for Admin Approval",
      6: "Cancelled",
    }),
    []
  );

  const statusColors = useMemo(
    () => ({
      "Order Placed": "#ca8a04",
      "Order Accepted": "#16a34a",
      "Food Ready": "#2563eb",
      "Food Preparing": "#16a34a",
      "Collect Food": "#2563eb",
      Served: "#16a34a",
      Cancelled: "#dc2626",
      "Waiting for Admin Approval": "#d97706",
    }),
    []
  );

   const fetchKots = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_today_kots&condition=branch&branch=${branch}&login_type=${loginType}&login_name=${username}`
      );
      const result = await res.json();

      const formattedData = result.map((item, index) => {
        const rawStatus = Number(item.kot_running_status);
        let displayStatus = baseStatusMap[rawStatus] || "Unknown";
        if (rawStatus === 2) {
          displayStatus =
            Number(loginType) === 4 ? "Food Preparing" : "Order Accepted";
        } else if (rawStatus === 3) {
          displayStatus =
            Number(loginType) === 4 ? "Collect Food" : "Food Ready";
        }
        return {
          sno: index + 1,
          table_name: item.table_name,
          service_type_name: item.service_type_name || "",
          is_self_order: Number(item.is_self_order) === 1,  
          item_name: item.item_name,
          remark_prod: item.remark_prod || "",
          item_qty: item.item_qty,
          kot_running_status: displayStatus,
          raw_status: rawStatus,
          initiated: item.kot_time,
          received: item.recieved_time,
          delivered: item.delivered_time,
          raw_id: item.id,
          order_ref: item.order_ref,
        };
      });

      setData(formattedData);
      setLastUpdated(new Date().toLocaleTimeString());
      setLoading(false);

      const hasPending = formattedData.some((i) => i.raw_status === 1);
      if (audioRef.current) {
        if (hasPending && audioRef.current.paused) {
          audioRef.current.play().catch(() => {});
        } else if (!hasPending && !audioRef.current.paused) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
      }
    } catch (err) {
      console.error("Error fetching KOTs:", err);
      setLoading(false);
    }
  }, [branch, baseStatusMap, loginType, username]);

  useEffect(() => {
    fetchKots();
    const interval = setInterval(fetchKots, 5000);
    return () => clearInterval(interval);
  }, [fetchKots]);

  // 🔵 TRANSFER TABLE — API CALL
  const handleTransferTable = async (kotId, newTable, order_ref, old_table_name) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=transfer_kot_table`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: kotId,
            table_name: newTable,
            order_ref,
            branch: branch,
            old_table_name: old_table_name,
          }),
        }
      );
      const result = await res.json();
      if (result.status === "updated" || result.status === "success") {
        fetchKots();
      } else {
        alert("Error transferring table: " + result.message);
      }
    } catch (err) {
      console.error("Error transferring table:", err);
    }
  };

  const handleTransferModal = (kot) => {
    setTransferModal({ show: true, kot });
    setNewTable(kot.table_name);
  };

  const confirmTransfer = () => {
    if (transferModal.kot && newTable) {
      handleTransferTable(
        transferModal.kot.raw_id,
        newTable,
        transferModal.kot.order_ref,
        transferModal.kot.table_name
      );
    }
    setTransferModal({ show: false, kot: null });
  };

  const cancelTransfer = () => setTransferModal({ show: false, kot: null });

 // 🖨️ GENERAL BROWSER PRINT
const executeGeneralPrint = async (rawId, isCancelled = false) => {
  // Open the window FIRST, synchronously, so it's tied to the click
  // and isn't blocked once we start awaiting the fetch.
  const w = window.open("", "_blank");

  try {
    const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_id&id=${rawId}`
    );
    const result = await res.json();
    if (!Array.isArray(result) || result.length === 0) {
      if (w) w.close();
      return;
    }

    const item = result[0];
    const tableName = item.table_name || "-";
    const kotDate = item.kot_date || "-";
    const kotTime = item.kot_time || "-";
    const daySrNo = item.day_srno || "—";

    const heading = isCancelled ? "CANCELLED ITEM" : "KOT";
    const rowStyle = isCancelled ? 'style="text-decoration: line-through;"' : "";

    const printContent = `
      <html>
      <head>
        <title>Cancelled Item Print - ${tableName}</title>
        <style>
          body { font-family: monospace; width: 300px; padding: 10px; color: #000; }
          .circle {
              width: 40px; height: 40px; border: 2px solid #000; border-radius: 50%;
              display: flex; align-items: center; justify-content: center; font-size: 18px; margin: 0 auto 10px auto; font-weight: bold;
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
          <h2>${heading}</h2>
          <h3>Table: ${tableName}</h3>
        </div>
        <div>${kotDate} ${kotTime}</div>
        <table>
          <tr ${rowStyle}>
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

    if (w) {
      w.document.open();
      w.document.write(printContent);
      w.document.close();
    } else {
      alert("Popup blocked — please allow popups for this site to print.");
    }
  } catch (e) {
    console.error("General single item print error", e);
    if (w) w.close();
  }
};

  // 🌐 WIFI PRINT
  const executeWifiPrint = async (rawId) => {
    const activeClientCode = clientCode || localStorage.getItem("clientCode");

    // 🔍 ADD THIS LINE — diagnostic log
    console.log("🔍 client_code for print:", activeClientCode, "| from context:", clientCode, "| from localStorage:", localStorage.getItem("clientCode"));

    if (!branchInfo?.printer_ip) {
      alert("Printer IP is not configured for this branch.");
      return;
    }

    // 🔍 ADD THIS BLOCK — guard against missing client_code
    if (!activeClientCode) {
      alert("Client code missing — please log out and log back in, then try again.");
      return;
    }

    try {
      const printUrl = `${PRINT_DIRECTLY}?key=dzital_key&pswd=Hibujji@123&transac=direct_print&kot_id=${rawId}&client_code=${activeClientCode}&printer_ip=${branchInfo.printer_ip}`;
      const printWindow = window.open(printUrl, "_blank");
      setTimeout(() => {
        try { printWindow.close(); } catch {}
      }, 2000);
    } catch (error) {
      console.error("WiFi Cancel Print Error:", error);
    }
  };

  // 🖨️ Shared helper — picks WiFi vs general print based on branch setting
    const printKot = (rawId, isCancelled = false) => {
      if (branchInfo.wifi_print === "1") {
        executeWifiPrint(rawId);
      } else {
        executeGeneralPrint(rawId, isCancelled);
      }
    };

  const updateStatus = async (id, status, remark = "", order_ref = null) => {
    try {
      let response;
      if (status === 2) {
        response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status_by_order_ref&order_ref=${order_ref}`
        );
        const result = await response.json();
        if (result.status === "updated" || result.status === "success") {
          fetchKots();
        } else {
          alert("Error updating status: " + result.message);
        }
        return;
      } else {
        let finalStatus = status;
        if (status === 5 && directKotCancel === "1") {
          finalStatus = 5; 
        }

        const payload = { id, kot_running_status: finalStatus, updated_by: username };
        if (status === 5 || finalStatus === 5) payload.remark_prod = remark;

        response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status&condition=branch&branch=${branch}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
      }

      const result = await response.json();
      if (result.status === "updated" || result.status === "success") {
        fetchKots();
        
        if ((status === 5) && directKotCancel === "1") {
          setPendingCancelKotId(id);
          setPendingOrderRef(order_ref);
          setPrintChoiceModal(true);
        }
      } else {
        alert("Error updating status: " + result.message);
      }
    } catch (err) {
      console.error("Error updating KOT status:", err);
    }
  };

  const handleActionClick = (kot, status) => {
    setSelectedKot({ ...kot, kot_running_status: status });
    setCancelReason("");
    setShowModal(true);
  };

  const confirmAction = () => {
    if (selectedKot) {
      if (selectedKot.kot_running_status === 5 && !cancelReason.trim()) {
        alert("Please enter a reason for cancellation.");
        return;
      }

      // 🔵 ACCEPT flow — ask "Print needed?" (Yes / No) instead of updating immediately
      if (selectedKot.kot_running_status === 2) {
        setPendingAcceptKot(selectedKot);
        setShowModal(false);
        setSelectedKot(null);
        setCancelReason("");
        setPrintNeededModal(true);
        return;
      }

      updateStatus(
        selectedKot.raw_id,
        selectedKot.kot_running_status,
        cancelReason,
        selectedKot.order_ref
      );
    }
    setShowModal(false);
    setSelectedKot(null);
    setCancelReason("");
  };

  const cancelAction = () => {
    setShowModal(false);
    setSelectedKot(null);
    setCancelReason("");
  };

  // 🔵 ACCEPT → PRINT NEEDED handlers
  const handlePrintNeededChoice = (shouldPrint) => {
    if (pendingAcceptKot) {
      updateStatus(
        pendingAcceptKot.raw_id,
        2,
        "",
        pendingAcceptKot.order_ref
      );
      if (shouldPrint) {
  printKot(pendingAcceptKot.raw_id, false);
}
    }
    setPrintNeededModal(false);
    setPendingAcceptKot(null);
  };

  // TABLE COLUMNS
  const columns = useMemo(() => {
    return [
      { Header: "S.No", accessor: "sno" },
      { Header: "Table", accessor: "table_name" },

      {
        Header: "Transfer Table",
        Cell: ({ row }) => {
          const r = row.original;
          const isCancelled = r.raw_status === 5 || r.raw_status === 6;

          return (
            <button
              className={`px-2 py-1 text-xs rounded font-medium ${
                isCancelled
                  ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                  : "bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
              }`}
              disabled={isCancelled}
              onClick={() => !isCancelled && handleTransferModal(r)}
            >
              {isCancelled ? "Cancelled" : "Transfer"}
            </button>
          );
        },
      },

      {
        Header: "Item",
        accessor: "item_name",
        Cell: ({ row }) => (
          <div>
            <div className="font-semibold text-gray-900">{row.original.item_name}</div>
            {row.original.remark_prod && (
              <div className="text-amber-700 text-xs mt-1 font-medium">
                Remark: {row.original.remark_prod}
              </div>
            )}
          </div>
        ),
      },
      { Header: "Qty", accessor: "item_qty" },

      {
        Header: "Status",
        accessor: "kot_running_status",
        Cell: ({ value }) => (
          <span
            className="px-2.5 py-1 text-xs rounded font-semibold text-white shadow-2xs"
            style={{ backgroundColor: statusColors[value] || "#64748b" }}
          >
            {value}
          </span>
        ),
      },

      {
        Header: "Actions",
        Cell: ({ row }) => {
          const r = row.original;
          const type = Number(loginType);

          if (r.raw_status === 5) {
            return (
              <span className="px-2.5 py-1 text-xs bg-amber-100 text-amber-800 border border-amber-300 rounded font-semibold">
                Waiting for Admin Approval
              </span>
            );
          }
          if (r.raw_status === 6) {
            return (
              <span className="px-2.5 py-1 text-xs bg-red-100 text-red-700 border border-red-300 rounded font-semibold">
                Cancelled
              </span>
            );
          }

          return (
            <div className="flex gap-1.5">
              {(type === 5 || type === 3) && (
                <>
                  <button
                    className="px-2.5 py-1 text-xs bg-green-600 hover:bg-green-700 text-white rounded font-medium shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleActionClick(r, 2)}
                    disabled={r.raw_status >= 2}
                  >
                    Accept
                  </button>
                  <button
                    className="px-2.5 py-1 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded font-medium shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleActionClick(r, 3)}
                    disabled={r.raw_status !== 2}
                  >
                    Ready
                  </button>
                </>
              )}

              {(type === 4 || type === 3) && (
                <button
                  className="px-2.5 py-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                  onClick={() => handleActionClick(r, 4)}
                  disabled={r.raw_status !== 3}
                >
                  Served
                </button>
              )}

              {(type === 1 || type === 2 || type === 3) && (
                <button
                  className="px-2.5 py-1 text-xs bg-red-600 hover:bg-red-700 text-white rounded font-medium shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                  onClick={() => handleActionClick(r, 5)}
                >
                  Cancel
                </button>
              )}
            </div>
          );
        },
      },
    ];
  }, [statusColors, loginType, activeTables, directKotCancel]);

  // 🔵 Filter by Offline / Online / All
  const visibleData = useMemo(() => {
    return data.filter((k) => {
    const isOnline =
      ONLINE_SET.includes(normSvc(k.service_type_name)) || k.is_self_order;
      if (kotFilter === "online") return isOnline;
      if (kotFilter === "offline") return !isOnline;
      return true; // "all"
    });
  }, [data, kotFilter]);

  const tableInstance = useTable({ columns, data: visibleData }, useGlobalFilter, useSortBy);
  const { getTableProps, getTableBodyProps, headerGroups, prepareRow, rows } = tableInstance;

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-gray-700 bg-gray-100 font-medium">
          <p>Loading KOT details...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <audio ref={audioRef} src="/alert.wav" loop />
      <div className="min-h-screen bg-gray-100 p-6 text-gray-900 text-sm">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-1">
          <h1 className="text-xl font-bold text-blue-900">
            {kotFilter === "online"
              ? "Online Orders (Zomato / Swiggy / Take Away)"
              : kotFilter === "offline"
              ? "KOT Details (Offline Orders)"
              : "KOT Details (All Orders)"}
          </h1>

          {/* 🔵 Offline / Online / All filter dropdown */}
          <div className="flex items-center gap-2">
            <label htmlFor="kotFilter" className="text-xs font-semibold text-gray-700">
              View:
            </label>
            <select
              id="kotFilter"
              className="text-xs border border-gray-300 rounded-lg px-2.5 py-1.5 bg-white text-gray-900 focus:outline-none focus:border-blue-500"
              value={kotFilter}
              onChange={(e) => setKotFilter(e.target.value)}
            >
              <option value="offline">Offline</option>
              <option value="online">Online</option>
              <option value="all">All</option>
            </select>
          </div>
        </div>

        <div className="mb-4 text-xs text-gray-500 font-medium">
          Last updated at: {lastUpdated || "—"}
        </div>

        <div className="overflow-x-auto bg-white rounded-xl shadow-sm border border-gray-200">
          <table
            {...getTableProps()}
            className="min-w-full border-collapse text-xs text-left"
          >
            <thead className="bg-blue-50 text-blue-900 border-b border-gray-200">
              {headerGroups.map((headerGroup) => (
                <tr {...headerGroup.getHeaderGroupProps()}>
                  {headerGroup.headers.map((column) => (
                    <th
                      {...column.getHeaderProps(column.getSortByToggleProps())}
                      className="px-3 py-2.5 border-b border-gray-200 font-bold cursor-pointer select-none"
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
              {rows.map((row) => {
                prepareRow(row);
                return (
                  <tr
                    {...row.getRowProps()}
                    className="hover:bg-blue-50/50 bg-white transition-colors"
                  >
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="px-3 py-2.5 border-b border-gray-200 text-gray-800">
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Status / Cancel Modal */}
        {showModal && selectedKot && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white text-gray-900 p-6 rounded-2xl shadow-2xl w-80 border border-gray-200">
              <h2 className="text-lg font-bold mb-3 text-blue-900">Confirm Action</h2>
              {selectedKot.kot_running_status === 5 ? (
                <>
                  <p className="mb-2 text-xs font-medium text-gray-600">Please enter reason for cancellation:</p>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg mb-4 text-xs text-gray-900 focus:outline-none focus:border-blue-500"
                    rows="3"
                  />
                </>
              ) : (
                <p className="mb-4 text-xs font-medium text-gray-600">Are you sure you want to change status?</p>
              )}
              <div className="flex justify-end gap-2.5">
                <button
                  className="px-3.5 py-1.5 text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors"
                  onClick={cancelAction}
                >
                  Cancel
                </button>
                <button
                  className="px-3.5 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-xs transition-colors"
                  onClick={confirmAction}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🔵 ACCEPT → PRINT NEEDED (Yes / No) Modal */}
        {printNeededModal && pendingAcceptKot && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white text-gray-900 p-6 rounded-2xl shadow-2xl w-80 border border-gray-200 text-center">
              <h2 className="text-lg font-bold mb-3 text-blue-900">Print KOT?</h2>
              <p className="mb-4 text-xs font-medium text-gray-600">
                Order accepted for Table {pendingAcceptKot.table_name}. Print needed?
              </p>
              <div className="flex justify-center gap-2.5">
                <button
                  className="px-3.5 py-1.5 text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors"
                  onClick={() => handlePrintNeededChoice(false)}
                >
                  No
                </button>
                <button
                  className="px-3.5 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-xs transition-colors"
                  onClick={() => handlePrintNeededChoice(true)}
                >
                  Yes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Transfer Modal */}
        {transferModal.show && transferModal.kot && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white text-gray-900 p-6 rounded-2xl shadow-2xl w-80 border border-gray-200">
              <h2 className="text-lg font-bold mb-3 text-blue-900">Transfer Table</h2>
              <p className="mb-2 text-xs font-medium text-gray-600">Select new table for KOT:</p>
              <select
                className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-lg mb-4 text-xs text-gray-900 focus:outline-none"
                value={newTable}
                onChange={(e) => setNewTable(e.target.value)}
              >
                {activeTables.map((t, i) => (
                  <option key={i} value={t.table_name}>
                    {t.table_name}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2.5">
                <button
                  className="px-3.5 py-1.5 text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition-colors"
                  onClick={cancelTransfer}
                >
                  Cancel
                </button>
                <button
                  className="px-3.5 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-xs transition-colors"
                  onClick={confirmTransfer}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🖨️ PRINT CHOICE MODAL (General Print vs WiFi Print Selection) */}
        {printChoiceModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-80 text-gray-900 text-center border border-gray-200">
              <h2 className="text-lg font-bold mb-1 text-blue-900">Item Cancelled Successfully</h2>
              <p className="text-xs text-gray-500 mb-5 font-medium">Choose how you would like to print the cancellation slip:</p>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch(
                        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_id&id=${pendingCancelKotId}`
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
                            remark: cancelReason || "Cancelled item",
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
                    } catch (err) {
                      console.error("Log error", err);
                    }

                    executeGeneralPrint(pendingCancelKotId, true);
                    setPrintChoiceModal(false);
                  }}
                  className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 shadow-sm transition-colors"
                >
                  🖨️ Cashier Print
                </button>

                <button
                  onClick={() => {
                    executeWifiPrint(pendingCancelKotId);
                    setPrintChoiceModal(false);
                  }}
                  className="w-full py-2.5 bg-green-600 text-white rounded-xl font-bold text-xs hover:bg-green-700 shadow-sm transition-colors"
                >
                  📶 WiFi Print
                </button>

                <button
                  onClick={() => setPrintChoiceModal(false)}
                  className="w-full py-2 bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-300 mt-1 transition-colors"
                >
                  Skip / Close
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </Layout>
  );
}

export default KotsByLogins;