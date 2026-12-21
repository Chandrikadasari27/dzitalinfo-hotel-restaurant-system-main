import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { API_BASE } from "../api/config";
import Layout from "../components/Layout";
import { useTable, useGlobalFilter, useSortBy } from "react-table";
import { useAuth } from "../context/AuthContext";

function KotsByLogins() {
  const { username, branch, loginType } = useAuth();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedKot, setSelectedKot] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [branchInfo, setBranchInfo] = useState({ name: "", address: "" });
  const audioRef = useRef(null);

  // 🔹 Fetch branch details once
  useEffect(() => {
    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=get&condition=branch&branch=${branch}`
        );
        const result = await res.json();
        if (Array.isArray(result) && result.length > 0) {
          setBranchInfo({
            name: result[0].name || "",
            address: result[0].address || "",
          });
        }
      } catch (err) {
        console.error("Error fetching branch details:", err);
      }
    };
    fetchBranchInfo();
  }, [branch]);

  const baseStatusMap = useMemo(
    () => ({
      1: "Order Placed",
      2: "Order Accepted",
      3: "Food Ready",
      4: "Served",
      5: "Cancelled",
    }),
    []
  );

  const statusColors = useMemo(
    () => ({
      "Order Placed": "#facc15",
      "Order Accepted": "#22c55e",
      "Food Ready": "#3b82f6",
      "Food Preparing": "#22c55e",
      "Collect Food": "#3b82f6",
      Served: "#22c55e",
      Cancelled: "#ef4444",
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
          item_name: item.item_name,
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

  // 🔑 Print KOT with auto-close logic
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
        .map((i) => `<tr><td>${i.item_qty}</td><td>${i.item_name}</td></tr>`)
        .join("");

      const printContent = `
        <html>
        <head>
          <title>KOT - ${tableName}</title>
          <style>
            body { font-family: monospace; width: 300px; padding: 10px; color: #000; }
            h2, h3 { text-align: center; margin: 0; padding: 0; }
            .header { margin-bottom: 10px; text-align: center; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            td { padding: 4px 2px; font-size: 20px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2 style="display:none;">${branchInfo.name}</h2>
            <div style="display:none;">${branchInfo.address}</div>
            <h3>KOT - ${tableName}</h3>
          </div>
          <div>${kotDate} ${kotTime}</div>
          <table>${kotItems}</table>
          <script>
            window.onload = () => {
              window.print();

              // ✅ Try to close after print
              window.onafterprint = () => {
                try { window.close(); } catch (err) {}
              };

              // ✅ Fallback: close automatically after 2s even if user cancels print
              setTimeout(() => {
                try { window.close(); } catch (err) {}
              }, 2000);
            };
          </script>
        </body>
        </html>
      `;

      const w = window.open("", "_blank", "width=400,height=600");
      if (!w) {
        alert("Popup blocked! Please allow popups for this site.");
        return;
      }
      w.document.write(printContent);
      w.document.close();
    } catch (e) {
      console.error("Print error", e);
    }
  };

  const updateStatus = async (id, status, remark = "", order_ref = null) => {
    try {
      let response;
      if (status === 2) {
        // Accept: Update status & then print KOT by order_ref
        response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status_by_order_ref&order_ref=${order_ref}`
        );

        const result = await response.json();
        if (result.status === "updated" || result.status === "success") {
          fetchKots();
          if (order_ref) await printKotByOrderRef(order_ref);
        } else {
          alert("Error updating status: " + result.message);
        }
        return;
      } else {
        const payload = { id, kot_running_status: status };
        if (status === 5) payload.remark_prod = remark;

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

  const columns = useMemo(() => {
    return [
      { Header: "S.No", accessor: "sno" },
      { Header: "Table", accessor: "table_name" },
      { Header: "Item", accessor: "item_name" },
      { Header: "Qty", accessor: "item_qty" },
      {
        Header: "Status",
        accessor: "kot_running_status",
        Cell: ({ value }) => (
          <span
            className="px-2 py-1 text-xs rounded text-white"
            style={{ backgroundColor: statusColors[value] || "#777" }}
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
          return (
            <div className="flex gap-1">
              {(type === 5 || type === 3) && (
                <>
                  <button
                    className="px-2 py-1 text-xs bg-green-500 text-white rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleActionClick(r, 2)}
                    disabled={r.raw_status >= 2}
                  >
                    Accept
                  </button>
                  <button
                    className="px-2 py-1 text-xs bg-blue-500 text-white rounded disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={() => handleActionClick(r, 3)}
                    disabled={r.raw_status !== 2}
                  >
                    Ready
                  </button>
                </>
              )}
              {(type === 4 || type === 3) && (
                <button
                  className="px-2 py-1 text-xs bg-green-500 text-white rounded disabled:opacity-40 disabled:cursor-not-allowed"
                  onClick={() => handleActionClick(r, 4)}
                  disabled={r.raw_status !== 3}
                >
                  Served
                </button>
              )}
              {(type === 1 || type === 2 || type === 3) && (
                <button
                  className="px-2 py-1 text-xs bg-red-500 text-white rounded disabled:opacity-40 disabled:cursor-not-allowed"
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
  }, [statusColors, loginType]);

  const tableInstance = useTable({ columns, data }, useGlobalFilter, useSortBy);
  const { getTableProps, getTableBodyProps, headerGroups, prepareRow, rows } =
    tableInstance;

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center text-white bg-gradient-to-b from-blue-900 to-black">
          <p>Loading KOT details...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <audio ref={audioRef} src="/alert.wav" loop />
      <div className="min-h-screen bg-gradient-to-b from-blue-900 to-black p-6 text-white text-sm">
        <h1 className="text-xl font-bold mb-2">KOT Details</h1>
        <div className="mb-4 text-xs text-gray-300">
          Last updated at: {lastUpdated || "—"}
        </div>

        <div className="overflow-x-auto bg-white bg-opacity-10 rounded">
          <table
            {...getTableProps()}
            className="min-w-full border border-gray-300 text-xs"
          >
            <thead className="bg-gray-200 bg-opacity-20 text-white">
              {headerGroups.map((headerGroup) => (
                <tr {...headerGroup.getHeaderGroupProps()}>
                  {headerGroup.headers.map((column) => (
                    <th
                      {...column.getHeaderProps(column.getSortByToggleProps())}
                      className="px-2 py-1 border cursor-pointer"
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
            <tbody {...getTableBodyProps()}>
              {rows.map((row) => {
                prepareRow(row);
                return (
                  <tr
                    {...row.getRowProps()}
                    className="hover:bg-gray-100 hover:bg-opacity-20"
                  >
                    {row.cells.map((cell) => (
                      <td {...cell.getCellProps()} className="px-2 py-1 border">
                        {cell.render("Cell")}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showModal && selectedKot && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white text-black p-6 rounded-lg shadow-lg w-80">
              <h2 className="text-lg font-bold mb-4">Confirm Action</h2>
              {selectedKot.kot_running_status === 5 ? (
                <>
                  <p className="mb-2">Please enter reason for cancellation:</p>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full p-2 border rounded mb-4 text-sm"
                    rows="3"
                  />
                </>
              ) : (
                <p className="mb-4">Are you sure you want to change status?</p>
              )}
              <div className="flex justify-end gap-3">
                <button
                  className="px-3 py-1 text-sm bg-gray-400 text-white rounded"
                  onClick={cancelAction}
                >
                  Cancel
                </button>
                <button
                  className="px-3 py-1 text-sm bg-blue-600 text-white rounded"
                  onClick={confirmAction}
                >
                  Confirm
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
