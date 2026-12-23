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

// 🔷 Common BLE thermal-printer service UUIDs
const BT_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
];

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
  const [kotFilter, setKotFilter] = useState(
    isOnlineView ? "online" : "all"
  );

  useEffect(() => {
    if (location.state?.kotFilter) {
      setKotFilter(location.state.kotFilter);
    }
  }, [location.state?.kotFilter]);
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

  /* 🔵 ACCEPT → SCOPE + PRINT METHOD MODAL STATE */
  const [printNeededModal, setPrintNeededModal] = useState(false);
  const [pendingAcceptKot, setPendingAcceptKot] = useState(null);
  const [acceptScope, setAcceptScope] = useState("item"); // "item" | "kot"

  /* 🔷 BLUETOOTH refs (printer stays paired until page reload) */
  const btDeviceRef = useRef(null);
  const btCharRef = useRef(null);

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
        const roomNo = String(item.room ?? item.room_no ?? "").trim();
        const isSelfOrder =
          Number(item.is_self_order) === 1 ||
          Number(item.self_order) === 1 ||
          String(item.source || "").toLowerCase() === "self_order";

        return {
          sno: index + 1,
          table_name: item.table_name,
          room_no: roomNo,
          service_type_name: item.service_type_name || "",
          is_self_order: isSelfOrder,
          customer_name: item.customer_name || "",
          mobile: item.mobile || "",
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

  /* ───────────────────────── PRINTING ───────────────────────── */

  // helper: fetch KOT rows by id
  const fetchKotItems = async (ids) => {
    const all = await Promise.all(
      ids.map(async (id) => {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_id&id=${id}`
        );
        const r = await res.json();
        return Array.isArray(r) && r.length ? r[0] : null;
      })
    );
    return all.filter(Boolean);
  };

  // 🖨️ GENERAL BROWSER PRINT (one slip, one or many items)
  const executeGeneralPrint = async (ids, isCancelled = false) => {
    // Open the window FIRST, synchronously, so it's tied to the click
    // and isn't blocked once we start awaiting the fetch.
    const w = window.open("", "_blank");

    try {
      const items = await fetchKotItems(ids);
      if (!items.length) {
        if (w) w.close();
        return;
      }

      const first = items[0];
      const heading = isCancelled ? "CANCELLED ITEM" : "KOT";
      const rowStyle = isCancelled ? 'style="text-decoration: line-through;"' : "";
      const rows = items
        .map(
          (item) => `
          <tr ${rowStyle}>
            <td>${item.item_qty}</td>
            <td>
              <div><b>${item.item_name}</b></div>
              ${item.remark_prod ? `<div style="font-size:14px; color:#000; font-weight:bold; margin-top:2px;">Remark: ${item.remark_prod}</div>` : ""}
            </td>
          </tr>`
        )
        .join("");

      const printContent = `
        <html>
        <head>
          <title>${heading} - ${first.table_name || ""}</title>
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
          <div class="circle">${first.day_srno || "—"}</div>
          <div class="header">
            <h2>${heading}</h2>
            <h3>Table: ${first.table_name || "-"}${first.room ? ` | Room: ${first.room}` : ""}</h3>
          </div>
          ${Number(first.is_self_order) === 1 && first.customer_name
          ? `<div style="text-align:center; font-size:16px; font-weight:bold;">${first.customer_name} - ${first.mobile || ""}</div>`
          : ""}
          <div>${first.kot_date || "-"} ${first.kot_time || "-"}</div>
          <table>${rows}</table>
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
      console.error("General print error", e);
      if (w) w.close();
    }
  };

  // 🌐 WIFI PRINT (one request per KOT id)
  const executeWifiPrint = (ids) => {
    const activeClientCode = clientCode || localStorage.getItem("clientCode");

    if (!branchInfo?.printer_ip) {
      alert("Printer IP is not configured for this branch.");
      return;
    }

    if (!activeClientCode) {
      alert("Client code missing — please log out and log back in, then try again.");
      return;
    }

    const openOne = (id) => {
      try {
        const printUrl = `${PRINT_DIRECTLY}?key=dzital_key&pswd=Hibujji@123&transac=direct_print&kot_id=${id}&client_code=${activeClientCode}&printer_ip=${branchInfo.printer_ip}`;
        const printWindow = window.open(printUrl, "_blank");
        setTimeout(() => {
          try { printWindow.close(); } catch {}
        }, 2000);
      } catch (error) {
        console.error("WiFi Print Error:", error);
      }
    };

    ids.forEach((id, i) => {
      if (i === 0) openOne(id); // first one inside the click
      else setTimeout(() => openOne(id), i * 1500);
    });
  };

  // 🔷 BLUETOOTH PRINT (Web Bluetooth + ESC/POS) — Chrome/Edge, HTTPS only
  const getBtCharacteristic = async () => {
    if (!navigator.bluetooth) {
      throw new Error(
        "Bluetooth printing is not supported in this browser (use Chrome/Edge over HTTPS)."
      );
    }
    let device = btDeviceRef.current;
    if (!device) {
      device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BT_SERVICES,
      });
      device.addEventListener("gattserverdisconnected", () => {
        btCharRef.current = null;
      });
      btDeviceRef.current = device;
    }
    if (btCharRef.current && device.gatt.connected) return btCharRef.current;

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    for (const s of services) {
      const chars = await s.getCharacteristics();
      const c = chars.find((ch) => ch.properties.write || ch.properties.writeWithoutResponse);
      if (c) {
        btCharRef.current = c;
        return c;
      }
    }
    throw new Error("No writable printer characteristic found.");
  };

  const executeBluetoothPrint = async (ids, isCancelled = false) => {
    try {
      // must be called first so pairing happens inside the click
      const ch = await getBtCharacteristic();
      const items = await fetchKotItems(ids);
      if (!items.length) return;

      const clean = (s) => String(s ?? "").replace(/[^\x20-\x7E]/g, "?");
      const first = items[0];
      const enc = new TextEncoder();
      const parts = [];
      const bytes = (...b) => parts.push(Uint8Array.from(b));
      const text = (s) => parts.push(enc.encode(s));

      bytes(0x1b, 0x40); // init
      bytes(0x1b, 0x61, 0x01); // center
      bytes(0x1d, 0x21, 0x11); // double size
      text(`${isCancelled ? "CANCELLED ITEM" : "KOT"}\n`);
      text(`#${clean(first.day_srno || "-")}\n`);
      text(`Table: ${clean(first.table_name)}\n`);
      bytes(0x1d, 0x21, 0x00); // normal size
      text(`${clean(first.kot_date)} ${clean(first.kot_time)}\n`);
      bytes(0x1b, 0x61, 0x00); // left
      text("--------------------------------\n");
      bytes(0x1b, 0x45, 0x01); // bold on
      items.forEach((it) => {
        text(`${clean(it.item_qty)} x ${clean(it.item_name)}\n`);
        if (it.remark_prod) text(`   Remark: ${clean(it.remark_prod)}\n`);
      });
      bytes(0x1b, 0x45, 0x00); // bold off
      text("--------------------------------\n\n\n\n");
      bytes(0x1d, 0x56, 0x00); // cut (ignored if unsupported)

      const total = parts.reduce((n, p) => n + p.length, 0);
      const buf = new Uint8Array(total);
      let off = 0;
      parts.forEach((p) => {
        buf.set(p, off);
        off += p.length;
      });

      const CHUNK = 100;
      for (let i = 0; i < buf.length; i += CHUNK) {
        const slice = buf.slice(i, i + CHUNK);
        if (ch.properties.writeWithoutResponse) await ch.writeValueWithoutResponse(slice);
        else await ch.writeValue(slice);
        await new Promise((r) => setTimeout(r, 30));
      }
    } catch (err) {
      console.error("Bluetooth print error:", err);
      alert("Bluetooth print failed: " + err.message);
    }
  };

  // 🖨️ Dispatcher: method = "general" | "wifi" | "bluetooth"
  const printKots = (ids, method, isCancelled = false) => {
    if (method === "wifi") return executeWifiPrint(ids);
    if (method === "bluetooth") return executeBluetoothPrint(ids, isCancelled);
    return executeGeneralPrint(ids, isCancelled);
  };

  /* ───────────────────────── STATUS UPDATES ───────────────────────── */

  const updateStatus = async (id, status, remark = "", order_ref = null) => {
    try {
      let finalStatus = status;
      if (status === 5 && directKotCancel === "1") {
        finalStatus = 5;
      }

      const payload = { id, kot_running_status: finalStatus, updated_by: username };
      if (status === 5 || finalStatus === 5) payload.remark_prod = remark;

      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status&condition=branch&branch=${branch}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();
      if (result.status === "updated" || result.status === "success") {
        fetchKots();

        if (status === 5 && directKotCancel === "1") {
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

  // pending items that belong to the same KOT (order_ref)
  const getSameKotPending = (kot) =>
    data.filter((r) => r.order_ref === kot.order_ref && r.raw_status === 1);

  // ✅ ACCEPT — single item OR whole KOT
  const acceptKot = async (kot, scope) => {
    try {
      let res;
      if (scope === "kot") {
        res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status_by_order_ref&order_ref=${kot.order_ref}`
        );
      } else {
        res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=update&table=update_kot_status&condition=branch&branch=${branch}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: kot.raw_id,
              kot_running_status: 2,
              updated_by: username,
            }),
          }
        );
      }
      const result = await res.json();
      if (result.status === "updated" || result.status === "success") {
        fetchKots();
      } else {
        alert("Error updating status: " + result.message);
      }
    } catch (err) {
      console.error("Error accepting KOT:", err);
    }
  };

  const handleActionClick = (kot, status) => {
    if (status === 2) {
      // Accept → straight to scope + print-method modal
      setPendingAcceptKot(kot);
      setAcceptScope("item");
      setPrintNeededModal(true);
      return;
    }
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

  // 🔵 ACCEPT handler — method: "general" | "wifi" | "bluetooth" | null (no print)
  const handleAcceptChoice = async (method) => {
    const kot = pendingAcceptKot;
    if (!kot) return;
    const scope = acceptScope;
    const ids =
      scope === "kot"
        ? getSameKotPending(kot).map((r) => r.raw_id)
        : [kot.raw_id];

    // start printing FIRST so window.open / Bluetooth pairing stay inside the click
    const printPromise = method ? printKots(ids, method, false) : Promise.resolve();

    setPrintNeededModal(false);
    setPendingAcceptKot(null);

    await acceptKot(kot, scope);
    await printPromise;
  };

  // TABLE COLUMNS
  const columns = useMemo(() => {
    return [
      { Header: "S.No", accessor: "sno" },
      { Header: "Table", accessor: "table_name" },
      {
        Header: "Room",
        accessor: "room_no",
        Cell: ({ value }) =>
          value ? (
            <span className="px-2 py-0.5 text-xs rounded bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
              {value}
            </span>
          ) : (
            <span className="text-gray-400">-</span>
          ),
      },
      {
      Header: "Customer",
      id: "customer",
      accessor: (r) => `${r.customer_name} ${r.mobile}`,
      Cell: ({ row }) => {
        const r = row.original;
        if (!r.is_self_order) return <span className="text-gray-400">-</span>;
        return (
          <div>
            <div className="font-semibold text-gray-900">{r.customer_name || "-"}</div>
            <div className="text-xs text-gray-600">📞 {r.mobile || "-"}</div>
          </div>
        );
      },
    },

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
              <option value="all">All</option>
              <option value="offline">Offline</option>
              <option value="online">Online</option>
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

        {/* 🔵 ACCEPT → SCOPE + PRINT METHOD Modal */}
        {printNeededModal && pendingAcceptKot && (() => {
          const sameKotCount = getSameKotPending(pendingAcceptKot).length;
          return (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <div className="bg-white text-gray-900 p-6 rounded-2xl shadow-2xl w-80 border border-gray-200 text-center">
                <h2 className="text-lg font-bold mb-1 text-blue-900">Accept Order</h2>
                <p className="mb-3 text-xs font-medium text-gray-600">
                  Table {pendingAcceptKot.table_name}
                </p>

                {/* Scope */}
                <div className="flex flex-col gap-2 mb-4 text-left text-xs font-medium">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={acceptScope === "item"}
                      onChange={() => setAcceptScope("item")}
                    />
                    This item only ({pendingAcceptKot.item_name})
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={acceptScope === "kot"}
                      onChange={() => setAcceptScope("kot")}
                    />
                    Whole KOT ({sameKotCount} pending item{sameKotCount === 1 ? "" : "s"})
                  </label>
                </div>

                <p className="mb-2 text-xs text-gray-500 font-medium">Accept &amp; print using:</p>
                <div className="flex flex-col gap-2">
                  <button
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs"
                    onClick={() => handleAcceptChoice("general")}
                  >
                    🖨️ General Print
                  </button>
                  <button
                    className="w-full py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs"
                    onClick={() => handleAcceptChoice("wifi")}
                  >
                    📶 WiFi Print
                  </button>
                  <button
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs"
                    onClick={() => handleAcceptChoice("bluetooth")}
                  >
                    🔷 Bluetooth Print
                  </button>
                  <button
                    className="w-full py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-semibold"
                    onClick={() => handleAcceptChoice(null)}
                  >
                    Accept without printing
                  </button>
                  <button
                    className="w-full py-1.5 text-gray-500 text-xs font-medium hover:underline"
                    onClick={() => {
                      setPrintNeededModal(false);
                      setPendingAcceptKot(null);
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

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

        {/* 🖨️ PRINT CHOICE MODAL (Cancel slip: General / WiFi / Bluetooth) */}
        {printChoiceModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-80 text-gray-900 text-center border border-gray-200">
              <h2 className="text-lg font-bold mb-1 text-blue-900">Item Cancelled Successfully</h2>
              <p className="text-xs text-gray-500 mb-5 font-medium">Choose how you would like to print the cancellation slip:</p>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={async () => {
                    // open print window synchronously (tied to click) via executeGeneralPrint
                    const printPromise = printKots([pendingCancelKotId], "general", true);
                    setPrintChoiceModal(false);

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

                    await printPromise;
                  }}
                  className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 shadow-sm transition-colors"
                >
                  🖨️ Cashier Print
                </button>

                <button
                  onClick={() => {
                    printKots([pendingCancelKotId], "wifi", true);
                    setPrintChoiceModal(false);
                  }}
                  className="w-full py-2.5 bg-green-600 text-white rounded-xl font-bold text-xs hover:bg-green-700 shadow-sm transition-colors"
                >
                  📶 WiFi Print
                </button>

                <button
                  onClick={() => {
                    printKots([pendingCancelKotId], "bluetooth", true);
                    setPrintChoiceModal(false);
                  }}
                  className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-xs hover:bg-indigo-700 shadow-sm transition-colors"
                >
                  🔷 Bluetooth Print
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