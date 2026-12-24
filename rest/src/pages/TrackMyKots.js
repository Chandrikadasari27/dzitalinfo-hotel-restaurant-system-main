import React, { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useTable } from "react-table";

function TrackMyKots() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const navigate = useNavigate();
  const { clientCode, tableName } = useParams();
  const [branch, setBranch] = useState("");
  const [searchParams] = useSearchParams();
  const [kotRoom, setKotRoom] = useState(""); // room saved with the order
  const [chargeInfo, setChargeInfo] = useState({ type: "1", percent: 0, amount: 0 });
  const [billWithKot, setBillWithKot] = useState(true);
  const hadOrdersRef = useRef(false);

    // ---- customer cancel ----
  const [cancelModal, setCancelModal] = useState({ show: false, row: null });
  const [cancelScope, setCancelScope] = useState("item"); // "item" | "kot"
  const [cancelRemark, setCancelRemark] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // name + mobile saved when the customer verified with OTP
  const customer = (() => {
    try {
      return (
        JSON.parse(localStorage.getItem(`selfOrderTableLock:${clientCode}`)) || {}
      );
    } catch {
      return {};
    }
  })();

  // Room: from the link, else from the saved order
  const room = (
    searchParams.get("room") ||
    searchParams.get("room_no") ||
    kotRoom ||
    customer.roomNo ||
    ""
  ).trim();

  // Status mapping
  const statusMap = {
    1: "Placed",
    2: "Accepted",
    3: "Ready",
    4: "Served",
    5: "Cancel",
  };

  const statusColors = {
    Placed: "bg-yellow-500",
    Accepted: "bg-emerald-600",
    Ready: "bg-blue-600",
    Served: "bg-emerald-600",
    Cancel: "bg-red-600",
    "Waiting for Admin Approval": "bg-amber-600",
  };

    // ✅ Resolve the branch that owns THIS table, by table lookup — same
  // approach as OrderBySelf, robust to multiple branches per client.
  useEffect(() => {
    const resolveBranchFromTable = async () => {
      try {
      const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=get&client_code=${encodeURIComponent(
        clientCode
      )}`
      );
        const data = await res.json();
        if (Array.isArray(data)) {
          const match = data.find(
            (t) =>
              (t.table_name || "").toLowerCase() ===
              (tableName || "").toLowerCase()
          );
          if (match) {
            setBranch(match.branch);
            setChargeInfo({
              type: String(match.charge_type ?? "1"), // 1 = %, 0 = flat ₹
              percent: Number(match.additional_charge_per || 0),
              amount: Number(match.additional_charge_amount || 0),
            });
          } else {
            console.error(`No table named "${tableName}" found for this client.`);
          }
        }
      } catch (err) {
        console.error("Error resolving branch from table:", err);
      }
    };
    if (clientCode && tableName) resolveBranchFromTable();
  }, [clientCode, tableName]);

  // Additional charge applies only when the branch has bill_with_kot ON
  useEffect(() => {
    if (!branch) return;
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${encodeURIComponent(
        branch
      )}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d) && d.length > 0) {
          const v = d[0].bill_with_kot;
          setBillWithKot(v === undefined || v === null || String(v) === "1");
        }
      })
      .catch(console.error);
  }, [branch]);

  // Fetch KOT details for selected table
  const fetchKots = async () => {
    if (!branch) return;
    try {
      const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
        tableName
      )}&condition=branch&branch=${encodeURIComponent(branch)}&client_code=${encodeURIComponent(clientCode)}`;

      console.log("Fetching:", url);

      const response = await fetch(url);
      const text = await response.text();
      console.log("Raw response:", text);

      let result;
      try {
        result = JSON.parse(text);
      } catch (err) {
        console.error("Response not valid JSON:", err);
        setData([]); // Clear data if JSON parsing fails
        setLoading(false);
        return;
      }

      const rows = Array.isArray(result.data) ? result.data : [];
      if (!result || result.status !== "success") {
        console.error("Invalid API response format:", result);
        setData([]); // Clear data if API returns error
        setLoading(false);
        return;
      }

      const formattedData = rows.map((item, index) => ({
        sno: index + 1,
        table_name: item.table_name,
        item_name: item.item_name,
        item_qty: item.item_qty,
        item_price: Number(item.item_price || 0),
        line_total: Number(item.item_price || 0) * Number(item.item_qty || 0),
        kot_running_status:
          parseInt(item.kot_running_status, 10) === 5
            ? "Waiting for Admin Approval"
            : statusMap[item.kot_running_status] || "Unknown",
        raw_status: parseInt(item.kot_running_status, 10),
        raw_id: item.id,
        order_ref: item.order_ref,
        remark_prod: item.remark_prod || "",
      }));

           setData(formattedData); // Overwrite old data
      setKotRoom(String(rows.find((r) => r.room)?.room || ""));

      if (rows.length > 0) {
        hadOrdersRef.current = true;
      } else if (hadOrdersRef.current) {
        // table was settled at checkout: release it and show all tables again
        try {
          localStorage.removeItem(`selfOrderTableLock:${clientCode}`);
        } catch {}
        navigate(`/order-page/${encodeURIComponent(clientCode)}`, {
          replace: true,
        });
        return;
      }
      setLastUpdated(new Date().toLocaleTimeString());
      setLoading(false);
    } catch (error) {
      console.error("Error fetching KOTs:", error);
      setData([]); // Clear data on error
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKots();
    const interval = setInterval(fetchKots, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableName, branch, clientCode]);

    // customer can cancel only if their OTP token was saved in the table lock
  const canCancelOnline = !!(customer.token && customer.mobile);

  // items of the same KOT that can still be cancelled (Placed / Accepted / Ready)
  const cancellableInKot = (row) =>
    data.filter(
      (r) =>
        r.order_ref === row?.order_ref && r.raw_status >= 1 && r.raw_status <= 3
    );

  const openCancel = (row) => {
    setCancelModal({ show: true, row });
    setCancelScope("item");
    setCancelRemark("");
  };

  const closeCancel = () => {
    setCancelModal({ show: false, row: null });
    setCancelRemark("");
  };

  const confirmCancel = async () => {
    const row = cancelModal.row;
    if (!row) return;
    if (!cancelRemark.trim()) {
      alert("Please enter a reason for cancellation.");
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=customer_cancel_kot&mobile=${encodeURIComponent(
          customer.mobile
        )}&otp_token=${encodeURIComponent(
          customer.token
        )}&client_code=${encodeURIComponent(clientCode)}&branch=${encodeURIComponent(branch)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scope: cancelScope,
            kot_id: row.raw_id,
            order_ref: row.order_ref,
            remark: cancelRemark.trim(),
            customer_name: customer.name,
          }),
        }
      );
      const result = await res.json();
      closeCancel();

      if (result.status === "success") {
        if (result.cancelled === 0 && result.pending_approval === 0) {
          alert("These items can no longer be cancelled (already served or cancelled).");
        } else if (result.pending_approval > 0) {
          alert(
            result.cancelled > 0
              ? `${result.cancelled} item(s) cancelled. ${result.pending_approval} item(s) already accepted by the kitchen were sent to admin for approval.`
              : "Already accepted by the kitchen. Cancel request sent to admin for approval."
          );
        } else {
          alert("Cancelled successfully.");
        }
        fetchKots();
      } else if (result.message === "Mobile not verified") {
        alert("Your verification expired. Please go to Order Again and verify your mobile once more.");
      } else {
        alert(result.message || "Could not cancel. Please try again.");
      }
    } catch (e) {
      console.error("Cancel error:", e);
      alert("Network error. Try again.");
    } finally {
      setCancelling(false);
    }
  };

  const columns = React.useMemo(
    () => [
      { Header: "S.No", accessor: "sno" },
      { Header: "Table", accessor: "table_name" },
      { Header: "Item", accessor: "item_name" },
            { Header: "Qty", accessor: "item_qty" },
      {
        Header: "Price",
        accessor: "item_price",
        Cell: ({ value }) => `₹${Number(value).toFixed(2)}`,
      },
      {
        Header: "Total",
        accessor: "line_total",
        Cell: ({ value }) => (
          <span className="font-extrabold">₹{Number(value).toFixed(2)}</span>
        ),
      },
      {
        Header: "Status",
        accessor: "kot_running_status",
        Cell: ({ value }) => (
          <span
            className={`px-2.5 py-1 text-[10px] font-extrabold rounded-full text-white ${
              statusColors[value] || "bg-gray-500"
            }`}
          >
            {value}
          </span>
        ),
      },
            {
        Header: "Action",
        id: "action",
        Cell: ({ row }) => {
          const r = row.original;
          if (r.raw_status === 5) {
            return (
              <span className="text-[10px] font-bold text-amber-700">
                Awaiting admin
              </span>
            );
          }
          if (r.raw_status >= 4 || !canCancelOnline) {
            return <span className="text-gray-300">-</span>;
          }
          return (
            <button
              onClick={() => openCancel(r)}
              className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-extrabold cursor-pointer"
            >
              Cancel
            </button>
          );
        },
      },
    ],
     [canCancelOnline]
  );

  const tableInstance = useTable({ columns, data });
  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } =
    tableInstance;

  // Cancelled items (status 5) are not part of the bill
  // waiting-for-admin items stay in the bill until the admin approves
  const billItems = data;
  const totalQty = billItems.reduce((s, r) => s + Number(r.item_qty || 0), 0);
  const itemsTotal = billItems.reduce((s, r) => s + r.line_total, 0);

  // items the customer cancelled after acceptance, waiting for admin
  const waitingItems = data.filter((r) => r.raw_status === 5);
  const waitingQty = waitingItems.reduce((s, r) => s + Number(r.item_qty || 0), 0);
  const waitingAmount = waitingItems.reduce((s, r) => s + r.line_total, 0);

  const chargeAmount = !billWithKot
    ? 0
    : chargeInfo.type === "0"
      ? chargeInfo.amount
      : (itemsTotal * chargeInfo.percent) / 100;

  const billTotal = Math.round(itemsTotal + chargeAmount); // same rounding as checkout

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 text-gray-500 text-sm">
        Loading order status...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 p-3 md:p-5">
      <div className="w-full max-w-3xl mx-auto">

        {/* HEADER CARD */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-4 mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg md:text-xl font-extrabold text-blue-900 truncate">
              Track My Order
            </h1>
            <p className="text-xs text-gray-500 truncate">
              Table: {tableName}
              {room && <span className="font-bold text-blue-800"> · Room {room}</span>}
            </p>
            {customer.name && customer.mobile && (
              <p className="text-xs font-bold text-emerald-700 truncate mt-0.5">
                👤 {customer.name} · 📞 {customer.mobile}
              </p>
            )}            
          </div>
          <button
            onClick={() =>
              navigate(
                `/order-page/${encodeURIComponent(clientCode)}${
                  room ? `?room=${encodeURIComponent(room)}` : ""
                }`
              )
            }
            className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs md:text-sm font-extrabold transition cursor-pointer shadow-sm"
          >
            Order Again
          </button>
        </div>

        <div className="text-xs text-gray-500 mb-2 px-1">
          Last updated at: {lastUpdated || "—"}
        </div>

        {/* TABLE CARD */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table {...getTableProps()} className="min-w-full text-xs">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                {headerGroups.map((headerGroup) => (
                  <tr {...headerGroup.getHeaderGroupProps()}>
                    {headerGroup.headers.map((column) => (
                      <th
                        {...column.getHeaderProps()}
                        className="px-3 py-2.5 text-left font-extrabold uppercase tracking-wide text-[10px]"
                      >
                        {column.render("Header")}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody {...getTableBodyProps()}>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="text-center py-10 text-gray-400"
                    >
                      No orders found for this table
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    prepareRow(row);
                    return (
                      <tr
                        {...row.getRowProps()}
                        className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                      >
                        {row.cells.map((cell) => (
                          <td
                            {...cell.getCellProps()}
                            className="px-3 py-2.5 text-gray-800 font-semibold"
                          >
                            {cell.render("Cell")}
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* BILL TOTAL */}
        {billItems.length > 0 && (
          <div className="mt-3 bg-white border border-gray-200 rounded-2xl shadow-sm p-4 space-y-1.5">
            <div className="flex justify-between text-xs font-bold text-gray-500">
              <span>Total Items</span>
              <span>{totalQty}</span>
            </div>
                        {chargeAmount > 0 && (
              <>
                <div className="flex justify-between text-xs font-bold text-gray-500">
                  <span>Items Total</span>
                  <span>₹{itemsTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-gray-500">
                  <span>
                    Additional Charge
                    {chargeInfo.type === "0" ? "" : ` (${chargeInfo.percent}%)`}
                  </span>
                  <span>+₹{chargeAmount.toFixed(2)}</span>
                </div>
              </>
            )}

            {waitingItems.length > 0 && (
              <div className="flex justify-between text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                <span>
                  Waiting for admin approval ({waitingQty} item{waitingQty === 1 ? "" : "s"})
                </span>
                <span>₹{waitingAmount.toFixed(2)} (included until approved)</span>
              </div>
            )}

            <div className="flex justify-between text-base font-extrabold text-emerald-700 pt-2 border-t border-gray-200">
              <span>Bill Total</span>
              <span>₹{billTotal.toFixed(2)}</span>
            </div>
            <p className="text-[10px] text-gray-400">
              Final amount is settled at checkout.
            </p>
          </div>
        )}

      </div>

      {/* CANCEL POPUP */}
      {cancelModal.show && cancelModal.row && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-5 w-full max-w-sm border border-gray-200">
            <h2 className="text-base font-extrabold text-red-700 mb-1">
              Do you really want to cancel?
            </h2>
            <p className="text-[11px] text-gray-500 mb-3">
              Items the kitchen has not accepted are cancelled immediately.
              Accepted items need admin approval.
            </p>

            <div className="flex flex-col gap-2 mb-3 text-xs font-semibold text-gray-800">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={cancelScope === "item"}
                  onChange={() => setCancelScope("item")}
                />
                This item only ({cancelModal.row.item_name})
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={cancelScope === "kot"}
                  onChange={() => setCancelScope("kot")}
                />
                Whole KOT ({cancellableInKot(cancelModal.row).length} item
                {cancellableInKot(cancelModal.row).length === 1 ? "" : "s"})
              </label>
            </div>

            <textarea
              value={cancelRemark}
              onChange={(e) => setCancelRemark(e.target.value)}
              placeholder="Reason for cancellation (required)"
              rows={3}
              className="w-full border border-gray-300 bg-gray-50 rounded-lg p-2.5 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-200"
            />

            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={closeCancel}
                disabled={cancelling}
                className="px-3.5 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold cursor-pointer"
              >
                No, keep it
              </button>
              <button
                onClick={confirmCancel}
                disabled={cancelling}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white text-xs font-extrabold cursor-pointer"
              >
                {cancelling ? "Cancelling..." : "Yes, cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TrackMyKots;
