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

  /* 🔵 TRANSFER TABLE — NEW */
  const [activeTables, setActiveTables] = useState([]);
  const [directKotCancel, setDirectKotCancel] = useState("0");
  const [transferModal, setTransferModal] = useState({
    show: false,
    kot: null,
  });
  const [newTable, setNewTable] = useState("");

  console.log("Username:", username);
  console.log("directKotCancel:", directKotCancel);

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
          setActiveTables(result); // Expect: [{table_name:"T1"}, ...]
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
      5: "Waiting for Admin Approval", // ✅ changed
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

  // Existing update status logic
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
        const payload = { id, kot_running_status: status, updated_by:username};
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

  // TABLE COLUMNS
  const columns = useMemo(() => {
    return [
      { Header: "S.No", accessor: "sno" },
      { Header: "Table", accessor: "table_name" },

      /* 🔵 TRANSFER TABLE — NEW COLUMN WITH MODAL */
      {
        Header: "Transfer Table",
        Cell: ({ row }) => {
          const r = row.original;
          const isCancelled = r.raw_status === 5;

          return (
            <button
              className={`px-2 py-1 text-xs rounded ${
                isCancelled
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-yellow-500 text-black"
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
            <div>{row.original.item_name}</div>
            {row.original.remark_prod && (
              <div className="text-yellow-300 text-xs mt-1">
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
           // ✅ If already cancelled → show text instead of buttons
    if (r.raw_status === 5) {
      return (
        <span className="px-2 py-1 text-xs bg-yellow-500 text-black rounded">
          Waiting for Admin Approval
        </span>
      );
    }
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
  }, [statusColors, loginType, activeTables, directKotCancel]);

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
        <h1 className="text-xl font-bold mb-2">KOT Details  </h1>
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

        {/* Status / Cancel Modal */}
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

        {/* Transfer Modal */}
        {transferModal.show && transferModal.kot && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white text-black p-6 rounded-lg shadow-lg w-80">
              <h2 className="text-lg font-bold mb-4">Transfer Table</h2>
              <p className="mb-2">Select new table for KOT:</p>
              <select
                className="w-full p-2 border rounded mb-4"
                value={newTable}
                onChange={(e) => setNewTable(e.target.value)}
              >
                {activeTables.map((t, i) => (
                  <option key={i} value={t.table_name}>
                    {t.table_name}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-3">
                <button
                  className="px-3 py-1 text-sm bg-gray-400 text-white rounded"
                  onClick={cancelTransfer}
                >
                  Cancel
                </button>
                <button
                  className="px-3 py-1 text-sm bg-blue-600 text-white rounded"
                  onClick={confirmTransfer}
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
