import React, { useState, useEffect, useRef, useMemo } from "react";
import { API_BASE } from "../api/config";
import { FaTable, FaSearch } from "react-icons/fa";
import { MdAdd } from "react-icons/md";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// A real seated table is named "Table ..." (Table 1a, Table 2b, etc.).
// Everything else in the `tables` list (Tiffins, Self Service, TakeAway,
// Zomato, Swiggy, or any future service type) reuses the same tables list
// but isn't an actual seat — so it should never show an Occupied/Available
// status.
const isSeatingTable = (tableName) =>
  /^table\b/i.test(String(tableName || "").trim());

const norm = (v) => String(v || "").trim().toLowerCase();

// how often we re-check whether the locked table has been checked out
const LOCK_VERIFY_INTERVAL_MS = 15000;

function SelfOrderByOtp() {
  const { username } = useAuth();
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [items, setItems] = useState([]);
  const [kotItems, setKotItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [branchInfo, setBranchInfo] = useState(null);
  const [allowedServiceTypes, setAllowedServiceTypes] = useState(null);
  const searchRef = useRef(null);
    const autoOpenRef = useRef(false); // open the locked table once, when the page loads
  const navigate = useNavigate();
  const [showKotDetails, setShowKotDetails] = useState(false);

  /* 🔵 ALREADY ORDERED (previous KOT items placed for this table) */
  const [previousOrders, setPreviousOrders] = useState([]);
  const [loadingPreviousOrders, setLoadingPreviousOrders] = useState(false);

  // ---------- Mobile + OTP verification (gate) ----------
  const [showOtpPopup, setShowOtpPopup] = useState(true);
  const [mobileNumber, setMobileNumber] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [verifiedMobile, setVerifiedMobile] = useState(""); // locked-in number once verified
  const [customerName, setCustomerName] = useState("");
  const [nameError, setNameError] = useState("");
  const [verifiedName, setVerifiedName] = useState("");
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  const { clientCode } = useParams();
  const location = useLocation();
const { urlRoom, urlService } = useMemo(() => {
  const params = new URLSearchParams(location.search);
  return {
    urlRoom: (params.get("room") || params.get("room_no") || "").trim(),
    urlService: (params.get("service") || "").trim(),
  };
}, [location.search]);

  const [branch, setBranch] = useState("");

  /* ============================================================
     TABLE LOCK
     After the customer places an order, their table is remembered on
     this device. Only that table is shown until it is checked out
     (i.e. the table has no more active KOT items).
  ============================================================ */
  const LOCK_KEY = `selfOrderTableLock:${clientCode}`;
  const [lockedTable, setLockedTable] = useState(null); // { tableName, serviceType, mobile, token }
  
  const displayTableLabel = urlRoom
    ? `ROOM ${urlRoom}`
    : selectedTable?.name || lockedTable?.tableName || "";

  const readLock = () => {
    try {
      const raw = localStorage.getItem(LOCK_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const saveLock = (lock) => {
    try {
      localStorage.setItem(LOCK_KEY, JSON.stringify(lock));
    } catch (e) {
      console.error("Could not save table lock:", e);
    }
    setLockedTable(lock);
  };

  const clearLock = () => {
    try {
      localStorage.removeItem(LOCK_KEY);
    } catch (e) {
      console.error("Could not clear table lock:", e);
    }
    setLockedTable(null);
  };

  // Restore the lock on page load / refresh. The mobile was already
  // verified for this order, so skip the OTP gate again.
  // Old locks without a token make the customer verify again.
  useEffect(() => {
    if (!clientCode) return;
    const lock = readLock();
    if (lock?.tableName) {
      setLockedTable(lock);
      if (lock.mobile && lock.token && lock.name) {
        setVerifiedMobile(lock.mobile);
        setVerifiedName(lock.name);
        setOtpToken(lock.token);
        setShowOtpPopup(false);
        autoOpenRef.current = true; // go straight to the order screen
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientCode]);

  // Release the lock once the table has no active KOT items (= checked out).
  // Network errors never release the lock.
const verifyLockedTable = async (lock) => {
  if (!lock?.tableName || !branch) return;
  try {
    const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
        lock.tableName
      )}&condition=branch&branch=${branch}&client_code=${clientCode}`
    );
    if (!res.ok) return;

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return; // blank/invalid response: don't release
    }
    if (data?.status !== "success" || !Array.isArray(data.data)) return;

    let list = data.data;

    // if (lock.serviceType) {
    //   list = list.filter(
    //     (i) =>
    //       !i.service_type_name ||
    //       norm(i.service_type_name) === norm(lock.serviceType)
    //   );
    // }

    if (list.length === 0) {
      clearLock();
      setSelectedTable(null);
      setPreviousOrders([]);
      fetchTables(); // refresh statuses so all tables show again
    }
  } catch (e) {
    console.error("Error verifying locked table:", e);
  }
};

  useEffect(() => {
    if (!lockedTable || !branch) return;
    verifyLockedTable(lockedTable);
    const interval = setInterval(
      () => verifyLockedTable(lockedTable),
      LOCK_VERIFY_INTERVAL_MS
    );
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedTable, branch]);


  useEffect(() => {
  if (!lockedTable || !branch) return;
  const check = () => {
    if (document.visibilityState === "visible") verifyLockedTable(lockedTable);
  };
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  return () => {
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("focus", check);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [lockedTable, branch]);

  // Resolve this client's (currently single) branch automatically.
  // If you later support multiple branches per client, swap this for
  // a branch-picker screen or route to the per-table QR flow instead.
  useEffect(() => {
    const resolveBranch = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=get&client_code=${clientCode}`
        );
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setBranch(data[0].name);
        }
      } catch (err) {
        console.error("Error resolving branch:", err);
      }
    };
    if (clientCode) resolveBranch();
  }, [clientCode]);

  const generateOrderRef = () => {
    const now = new Date();
    const Y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const H = String(now.getHours()).padStart(2, "0");
    const i = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");
    const random = Math.floor(Math.random() * (100 - 10 + 1)) + 10;
    return `${Y}${m}${d}${H}${i}${s}${random}`;
  };

  const orderRef = generateOrderRef();

  // Resend OTP countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const isValidMobile = (val) => /^[6-9]\d{9}$/.test(val.trim());

    const handleSendOtp = async () => {
      setOtpError("");
      if (customerName.trim().length < 2) {
        setNameError("Enter your name");
        return;
      }
      setNameError("");
      if (!isValidMobile(mobileNumber)) {
        setMobileError("Enter a valid 10-digit mobile number");
        return;
      }
    setMobileError("");
    setOtpLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=send_otp&mobile=${mobileNumber.trim()}&client_code=${clientCode}&module=rest`
      );
      const data = await res.json();
      if (data.status === "sent") {
        setOtpSent(true);
        setResendIn(30);
        if (data.dev_otp) alert("DEV OTP: " + data.dev_otp); // remove in production
      } else {
        setOtpSent(true);
        setResendIn(0);
        setOtpError(data.message || "Could not send OTP. Enter OTP if you have it.");
      }
    } catch {
      setOtpSent(true);
      setResendIn(0);
      setOtpError("Network error. Enter OTP if you have it.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleChangeMobile = () => {
    setOtpSent(false);
    setOtp("");
    setOtpError("");
  };

  const handleVerifyOtp = async () => {
    setOtpLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=verify_otp&mobile=${mobileNumber.trim()}&otp=${otp}&client_code=${clientCode}&module=rest`
      );
      const raw = await res.text();
      let data = null;
      try {
        data = JSON.parse(raw);
      } catch {
        setOtpError(raw.trim().slice(0, 140) || "Invalid server response.");
        return;
      }
      if (data.status === "verified") {
        setVerifiedMobile(mobileNumber.trim());
        setVerifiedName(customerName.trim());
        setOtpToken(data.token);
        setShowOtpPopup(false);
        setOtp("");
        setOtpError("");
      } else {
        setOtpError(data.message || "Invalid OTP");
      }
    } catch {
      setOtpError("Network error. Try again.");
    } finally {
      setOtpLoading(false);
    }
  };

  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.focus();
    }
  }, [selectedCategory, selectedTable]);

  const fetchTables = async () => {
    if (!branch) return;
    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get&condition=get_status_active_tables&branch=${branch}&client_code=${clientCode}`
      );
    const data = await response.json();

    const mappedTables = data
    // only tables with Online Order ON (missing value = ON, so old rows still work)
    .filter((t) => String(t.online_order ?? "0") === "1")
    .map((t, idx) => ({
        id: idx + 1,
        name: t.table_name,
        seats: 4,
        status: t.table_booked_status === "1" ? "Occupied" : "Available",
        service_type_name: t.service_type_name || "Dine In",
    }));
    setTables(mappedTables);
    } catch (error) {
      console.error("Error fetching tables:", error);
    }
  };

  useEffect(() => {
    const fetchCategories = async () => {
      if (!branch) return;
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=get&condition=get_active_groups&branch=${branch}&client_code=${clientCode}`
        );
        const data = await res.json();
        setCategories(data);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };
    fetchCategories();
  }, [branch, clientCode]);

  useEffect(() => {
    const fetchItems = async () => {
      if (!branch) return;
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get&condition=get_active_items&branch=${branch}&client_code=${clientCode}`
        );
        const data = await res.json();
        setItems(data);
      } catch (error) {
        console.error("Error fetching items:", error);
      }
    };
    fetchItems();
  }, [branch, clientCode]);

  useEffect(() => {
    fetchTables();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch, clientCode]);

  useEffect(() => {
  if (!branch || selectedTable) return;
  const interval = setInterval(() => {
    if (document.visibilityState === "visible") fetchTables();
  }, 10000);
  return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [branch, selectedTable]);

  useEffect(() => {
    const fetchBranchInfo = async () => {
      if (!branch) return;
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}&client_code=${clientCode}`
        );
        const data = await res.json();
        if (data && data.length > 0) {
          setBranchInfo(data[0]);
        }
      } catch (error) {
        console.error("Error fetching branch info:", error);
      }
    };
    fetchBranchInfo();
  }, [branch, clientCode]);
  useEffect(() => {
    if (!clientCode || !branch) return;

    const fetchAllowedServiceTypes = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=service_types&client_code=${encodeURIComponent(
            clientCode
          )}&branch=${encodeURIComponent(branch)}`
        );
        const data = await res.json();
        if (Array.isArray(data)) {
          const activeNames = data
            .filter(
              (s) =>
                s.online_order_status === undefined ||
                s.online_order_status === null ||
                String(s.online_order_status) === "1" ||
                s.online_order_status === true
            )
            .map((s) => norm(s.name))
            .filter(Boolean);

          setAllowedServiceTypes(activeNames);
        }
      } catch (err) {
        console.error("Error fetching service types:", err);
      }
    };

    fetchAllowedServiceTypes();
  }, [clientCode, branch]);

  /* 🔵 ALREADY ORDERED — fetch existing KOT items placed for this table */
  // optional serviceTypeName so two tables with the same name
  // in different service types don't get mixed together
  const fetchKotDetails = async (tableName, serviceTypeName = "") => {
    if (!tableName) {
      setPreviousOrders([]);
      return [];
    }

    setLoadingPreviousOrders(true);

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
          tableName
        )}&condition=branch&branch=${branch}&client_code=${clientCode}`
      );

      const data = await res.json();

      let result =
        data?.status === "success" && Array.isArray(data.data)
          ? data.data
          : [];

          if (serviceTypeName) {
            const filtered = result.filter(
              (i) =>
                !i.service_type_name ||
                norm(i.service_type_name) === norm(serviceTypeName)
            );
            result = filtered.length > 0 ? filtered : result;
          }
      setPreviousOrders(result);

      return result;
    } catch (error) {
      console.error("Error fetching already-ordered KOT details:", error);
      setPreviousOrders([]);
      return [];
    } finally {
      setLoadingPreviousOrders(false);
    }
  };

    // After "Order Again", skip the table list and open the locked table directly
  useEffect(() => {
    if (!autoOpenRef.current) return;
    if (!lockedTable || !branch || selectedTable || showOtpPopup) return;

    autoOpenRef.current = false; // only once, so "Back to Tables" still works
    const target = {
      id: 1,
      name: lockedTable.tableName,
      status: "Occupied",
      service_type_name: lockedTable.serviceType || "Dine In",
    };
    setSelectedTable(target);
    setSelectedCategory(null);
    setKotItems([]);
    setSearchTerm("");
    setSelectedItem(null);
    fetchKotDetails(target.name, target.service_type_name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedTable, branch, selectedTable, showOtpPopup]);

  const filteredItems = searchTerm
    ? items.filter((item) =>
        item.item_name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : selectedCategory
    ? items.filter((item) => item.group === selectedCategory.item_name)
    : [];

const handleSelectTable = (table) => {
  if (showOtpPopup) return;

  // Occupied seating tables are shown, but cannot be ordered
  // (the customer's own locked table is still allowed)
  const isMine =
    lockedTable && norm(table.name) === norm(lockedTable.tableName);
  if (!isMine && isSeatingTable(table.name) && table.status !== "Available") {
    return;
  }

  // if locked, always order into the locked table
  const target = lockedTable
    ? {
        ...table,
        name: lockedTable.tableName,
        service_type_name: lockedTable.serviceType || table.service_type_name,
      }
    : table;

  setSelectedTable(target);
  setSelectedCategory(null);
  setKotItems([]);
  setSearchTerm("");
  setSelectedItem(null);
  fetchKotDetails(target.name, target.service_type_name);
};

  const handleBackToTables = () => {
    setSelectedTable(null);
    setPreviousOrders([]);
  };

  // works even if the customer hasn't opened a table —
  // falls back to the locked table
  const handleTrackOrder = () => {
    const trackName = selectedTable?.name || lockedTable?.tableName;
    if (!trackName) {
      alert("Select your table first, then tap Track My Order.");
      return;
    }
    const qs = urlRoom ? `?room=${encodeURIComponent(urlRoom)}` : "";
    navigate(
      `/track-my-kots/${encodeURIComponent(clientCode)}/${encodeURIComponent(
        trackName
      )}${qs}`
    );
  };

  const handleSelectCategory = (category) => {
    setSelectedCategory(category);
    setSearchTerm("");
    setSelectedItem(null);
  };

  const handleAddItem = (item) => {
    setSelectedItem(item.id);
    const existing = kotItems.find((i) => i.id === item.id);
    if (existing) {
      setKotItems(
        kotItems.map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        )
      );
    } else {
      setKotItems([
        ...kotItems,
        {
          ...item,
          quantity: 1,
          name: item.item_name,
          price: item.item_price,
          group_name: item.group,
        },
      ]);
    }
    setSearchTerm("");
    if (searchRef.current) {
      searchRef.current.focus();
    }
  };

  const handleIncrease = (item) => {
    setKotItems(
      kotItems.map((i) =>
        i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
      )
    );
  };

  const handleDecrease = (item) => {
    setKotItems(
      kotItems
        .map((i) =>
          i.id === item.id ? { ...i, quantity: i.quantity - 1 } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleFinalizeKOT = async () => {
    if (!selectedTable || kotItems.length === 0) {
      alert("Select table and add items first!");
      return;
    }

    setProcessing(true);

    try {
      const normalizedRoom = String(urlRoom || "").trim();
      const payload = kotItems.map((item) => ({
        table_name: selectedTable.name,
        item_name: item.name,
        item_qty: item.quantity,
        group_name: item.group_name,
        item_price: item.price,
        branch: branch,
        mobile: verifiedMobile,
        customer_name: verifiedName,
        service_type_name: selectedTable.service_type_name || "Dine In",
        room_no: normalizedRoom,
        is_online_order: 1,
        order_type: "online",
      }));

      const roomQuery = normalizedRoom
        ? `&room_no=${encodeURIComponent(normalizedRoom)}`
        : "";
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username || "self_order"}&branch=${branch}&order_ref=${orderRef}&mobile=${verifiedMobile}&customer_name=${encodeURIComponent(verifiedName)}&source=self_order&self_order=1&order_type=online&otp_token=${otpToken}&service_type_name=${encodeURIComponent(
          selectedTable.service_type_name || "Dine In"
        )}&client_code=${clientCode}${roomQuery}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      // Only lock the table if the order was really saved.
      let result = null;
      try {
        result = await res.json();
      } catch {
        result = null;
      }
      const failedStatus =
        result?.status &&
        !["success", "ok", "inserted"].includes(String(result.status).toLowerCase());
      if (!res.ok || failedStatus) {
        alert(
            result?.message === "Mobile not verified"
            ? "Your mobile verification expired. Please refresh and verify again."
            : result?.message === "Online ordering is not available for this table"
            ? "Online ordering is not available for this table."
            : result?.message === "Table is already occupied"
            ? "This table is already occupied. Please choose another table."
            : "Could not place your order. Please try again."
        );
        if (result?.message === "Table is already occupied") {
          setSelectedTable(null);
          setKotItems([]);
          fetchTables(); // refresh so the table shows as occupied
        }
        setProcessing(false);
        return;
        }

      // remember this customer's table (and room if present) until checked out
      saveLock({
        tableName: selectedTable.name,
        serviceType: selectedTable.service_type_name || "Dine In",
        roomNo: String(urlRoom || "").trim(),
        mobile: verifiedMobile,
        name: verifiedName,
        token: otpToken,
      });

      setSelectedTable(null);
      setSelectedCategory(null);
      setKotItems([]);
      setSearchTerm("");
      setSelectedItem(null);
      setPreviousOrders([]);
      setProcessing(false);

      setShowSuccessPopup(true);

      fetchTables();
    } catch (error) {
      console.error("Error sending KOT to server:", error);
      setProcessing(false);
    }
  };

  /* 🔵 ALREADY ORDERED — reusable summary panel (used on desktop + mobile) */
   const currentTotal = kotItems.reduce(
    (acc, i) => acc + i.quantity * parseFloat(i.price || 0),
    0
  );
  const currentCount = kotItems.reduce((acc, i) => acc + i.quantity, 0);
  const previousTotal = previousOrders.reduce(
    (acc, i) =>
      acc +
      (parseFloat(i.total_amount) ||
        parseFloat(i.item_qty || 0) * parseFloat(i.item_price || 0)),
    0
  );

  const renderAlreadyOrdered = () => {
    if (!selectedTable) return null;
    if (!loadingPreviousOrders && previousOrders.length === 0) return null;

    return (
      <div className="bg-orange-50 border border-orange-300 rounded-xl p-3 mb-3">
        <div className="text-xs font-extrabold text-orange-900 mb-2">
          Already Ordered
        </div>

        {loadingPreviousOrders ? (
          <p className="text-xs text-orange-700">Loading...</p>
        ) : (
          <div className="max-h-32 overflow-y-auto space-y-1">
            {previousOrders.map((item, index) => (
              <div
                key={index}
                className="flex justify-between gap-2 bg-white border border-orange-200 rounded-lg p-2"
              >
                <span className="text-[11px] font-semibold text-gray-800">
                  {item.item_name}
                  {item.remark_prod && ` (${item.remark_prod})`}
                  {item.item_price && (
                    <span className="block text-[10px] text-orange-700">
                      ₹{parseFloat(item.item_price).toFixed(2)} each
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-bold bg-orange-600 text-white px-1.5 py-0.5 rounded">
                  × {item.item_qty ?? item.quantity ?? 0}
                </span>
              </div>
            ))}
          </div>
        )}

        {!loadingPreviousOrders && (
          <div className="flex justify-between border-t border-orange-200 mt-2 pt-2 text-xs font-extrabold text-orange-900">
            <span>Already ordered total</span>
            <span>₹{previousTotal.toFixed(2)}</span>
          </div>
        )}
      </div>
    );
  };

  // tables shown on the selection screen.
  // While a table is locked, only that table is visible.
  const visibleTables = lockedTable
    ? (() => {
        const match = tables.filter(
          (t) =>
            norm(t.name) === norm(lockedTable.tableName) &&
            norm(t.service_type_name) === norm(lockedTable.serviceType)
        );
        return match.length > 0
          ? match
          : [
              {
                id: 1,
                name: lockedTable.tableName,
                status: "Occupied",
                service_type_name: lockedTable.serviceType || "Dine In",
              },
            ];
      })()
    : tables;

      // Show Service = Yes  → group tables by service type
      // Show Service = No   → one flat list, no service type grouping
      const serviceEnabled = String(branchInfo?.service_type_show ?? "0") === "1";

      const tableGroups = !branchInfo
        ? []
        : serviceEnabled
        ? Object.entries(
            visibleTables.reduce((acc, t) => {
              const key = t.service_type_name || "Dine In";
              if (
                Array.isArray(allowedServiceTypes) &&
                allowedServiceTypes.length > 0 &&
                !allowedServiceTypes.includes(norm(key))
              ) {
                return acc;
              }
              if (!acc[key]) acc[key] = [];
              acc[key].push(t);
              return acc;
            }, {})
          )
        : [["Tables", visibleTables]];

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 pb-48 md:pb-4 overflow-y-auto">

      {/* TOP BAR — name left, Track My Order right (no admin nav) */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg md:text-xl font-extrabold text-gray-900 truncate">
            {branchInfo?.name || "Company Name"}
          </h1>
          <p className="text-xs text-gray-500 truncate">
            {branchInfo?.address || ""}
          </p>
                    {verifiedName && verifiedMobile && (
            <p className="text-xs font-bold text-emerald-700 truncate mt-0.5">
              👤 {verifiedName} · 📞 {verifiedMobile}
            </p>
          )}
        </div>
        <button
          onClick={handleTrackOrder}
          className="shrink-0 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs md:text-sm font-extrabold transition cursor-pointer shadow-sm"
        >
          Track My Order
        </button>
      </div>

      {processing && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[100]">
          <div className="bg-white rounded-2xl shadow-2xl p-6 text-center">
            <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mx-auto" />
            <h3 className="text-sm font-extrabold text-gray-900 mt-4">
              Processing...
            </h3>
            <p className="text-xs text-gray-500 mt-1">Please wait.</p>
          </div>
        </div>
      )}

      <div className="p-3 md:p-5">

        {!selectedTable ? (
          /* ============================================================
             TABLE SELECTION — grouped by service type, Orders.jsx style
          ============================================================ */
          <div className="w-full max-w-7xl mx-auto space-y-4">

            {/* locked-table notice */}
            {lockedTable && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3 text-xs text-emerald-900 font-semibold">
                Your table <strong>{lockedTable.tableName}</strong> is shown
                below. Tap it to add more items, or use Track My Order to see
                your order status. It stays here until your bill is settled.
              </div>
            )}

            {tableGroups.map(([serviceName, group]) => (
              <div
                key={serviceName}
                className="bg-white border border-gray-200 rounded-2xl shadow-sm p-4"
              >
                <div className="flex items-center justify-between mb-3 border-b border-gray-100 pb-2">
                  <h2 className="text-xs font-extrabold text-blue-900 uppercase tracking-wide flex items-center gap-1.5">
                    <FaTable className="text-emerald-600 text-sm" />
                    {serviceName}
                  </h2>
                  <span className="text-[10px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full font-bold">
                    {group.length} Tables
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
                  {group.map((table) => {
                    const seatingTable = isSeatingTable(table.name);
                    const occupied = seatingTable && table.status !== "Available";
                    const isMine =
                      lockedTable && norm(table.name) === norm(lockedTable.tableName);
                    const blocked = occupied && !isMine;

                    return (
                      <div
                        key={table.id}
                       onClick={blocked ? undefined : () => handleSelectTable(table)}
                       className={`${blocked ? "cursor-not-allowed opacity-70 pointer-events-none" : "cursor-pointer"} rounded-xl border p-2.5 transition shadow-sm flex flex-col justify-between ${
                          occupied
                            ? "bg-red-50 border-red-300"
                            : "bg-emerald-50/50 border-emerald-200 hover:border-emerald-400"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              occupied
                                ? "bg-red-600 text-white"
                                : "bg-emerald-600 text-white"
                            }`}
                          >
                            <FaTable className="text-xs" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-black text-xs sm:text-sm text-gray-900 truncate">
                              {table.name}
                            </div>
                          </div>
                        </div>

                        {seatingTable && (
                          <p
                            className={`text-[10px] font-bold mb-2 ${
                              occupied ? "text-red-700" : "text-emerald-700"
                            }`}
                          >
                            {table.status}
                          </p>
                        )}

                        <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectTable(table);
                        }}
                        disabled={blocked}
                        className={`w-full py-2 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition shadow-xs ${
                          blocked
                            ? "bg-red-400 cursor-not-allowed"
                            : "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                        }`}
                      >
                        {blocked ? (
                          "🚫 Occupied"
                        ) : (
                          <>
                            <MdAdd className="text-sm" />
                            Order
                          </>
                        )}
                      </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* ============================================================
             ORDER SCREEN
          ============================================================ */
          <div className="w-full max-w-[1600px] mx-auto">

            {/* ACTIVE TABLE BAR */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-3 mb-3 flex items-center justify-between gap-2">
              <button
                onClick={handleBackToTables}
                className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-extrabold transition cursor-pointer"
              >
                ← Back to Tables
              </button>
              <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-300 px-3.5 py-1.5 rounded-xl">
                <FaTable className="text-emerald-700" />
                <div>
                  <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide leading-none">
                    {urlRoom ? "Your Room" : "Your Table"}
                  </div>
                  <div className="text-sm font-black text-emerald-950 mt-0.5">
                    {displayTableLabel}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)_350px] gap-3">

              {/* CATEGORIES */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-2 flex flex-col">
                <div className="px-2 py-2 border-b border-gray-100 mb-1">
                  <h3 className="text-xs font-extrabold text-gray-800">
                    Categories
                  </h3>
                </div>

                <div className="flex xl:flex-col gap-1.5 overflow-x-auto xl:overflow-x-visible xl:overflow-y-auto max-h-[70vh] py-1">
                  {categories.map((cat) => {
                    const count = items.filter(
                      (item) => item.group === cat.item_name
                    ).length;
                    const active = selectedCategory?.item_name === cat.item_name;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => handleSelectCategory(cat)}
                        className={`shrink-0 xl:w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left border cursor-pointer ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-700"
                            : "bg-gray-50 text-gray-800 border-gray-200 hover:bg-emerald-50"
                        }`}
                      >
                        <span className="text-xs font-bold flex-1 truncate">
                          {cat.item_name}
                        </span>
                        <span className="text-[10px] opacity-70">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ITEMS */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-3 min-w-0">
                <div className="relative mb-3">
                  <input
                    ref={searchRef}
                    type="text"
                    placeholder="Search items..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-300 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                </div>

                {/* Already Ordered — mobile inline summary above item grid */}
                <div className="xl:hidden">{renderAlreadyOrdered()}</div>

                {kotItems.length > 0 && (
                  <div className="xl:hidden mb-3">
                    <button
                      className="px-3 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg w-full text-xs font-extrabold cursor-pointer"
                      onClick={() => setShowKotDetails(true)}
                    >
                      View Current Order ({kotItems.reduce((acc, i) => acc + i.quantity, 0)} items · ₹
                      {kotItems
                        .reduce((acc, i) => acc + i.quantity * parseFloat(i.price || 0), 0)
                        .toFixed(2)})
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-[70vh] overflow-y-auto">
                  {filteredItems.map((item) => {
                    const active = selectedItem === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleAddItem(item)}
                        className={`text-left rounded-xl border overflow-hidden bg-white shadow-sm transition cursor-pointer p-2 min-h-[70px] flex flex-col justify-center ${
                          active
                            ? "border-emerald-600 ring-2 ring-emerald-200"
                            : "border-gray-200 hover:border-emerald-400"
                        }`}
                      >
                        <div className="text-xs font-extrabold text-gray-900 leading-tight">
                          {item.item_name}
                        </div>
                        <div className="text-[11px] font-bold text-emerald-700 mt-1">
                          ₹{parseFloat(item.item_price).toFixed(2)}
                        </div>
                      </button>
                    );
                  })}

                  {filteredItems.length === 0 && (
                    <div className="col-span-full py-16 text-center">
                      <p className="text-sm text-gray-500">
                        Select a category or search for an item
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* CURRENT ORDER (KOT) — desktop only */}
              <div className="hidden xl:flex bg-white rounded-xl border border-gray-200 shadow-sm p-3 flex-col h-[calc(100vh-140px)]">
                {renderAlreadyOrdered()}

                <div className="flex items-center justify-between border-b border-gray-200 pb-2 mb-2 shrink-0">
                  <h3 className="text-sm font-extrabold text-blue-900">Your Order</h3>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-1 rounded-full font-bold">
                    {kotItems.reduce((acc, i) => acc + i.quantity, 0)} items
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {kotItems.length === 0 ? (
                    <p className="text-xs text-gray-500 py-8 text-center">No items added yet.</p>
                  ) : (
                    kotItems.map((item) => (
                      <div
                        key={item.id}
                        className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 flex justify-between items-center"
                      >
                                                <div>
                          <span className="text-xs font-bold text-gray-900">{item.name}</span>
                          <div className="text-[11px] font-semibold text-emerald-700">
                            ₹{parseFloat(item.price || 0).toFixed(2)} × {item.quantity} = ₹
                            {(item.quantity * parseFloat(item.price || 0)).toFixed(2)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            className="w-7 h-7 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer"
                            onClick={() => handleDecrease(item)}
                          >
                            -
                          </button>
                          <span className="w-6 text-center text-xs font-extrabold">
                            {item.quantity}
                          </span>
                          <button
                            className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                            onClick={() => handleIncrease(item)}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="border-t border-gray-200 pt-3 mt-2 shrink-0">
                                   <div className="flex justify-between text-xs font-bold text-gray-500 mb-1">
                    <span>Total Items</span>
                    <span>{currentCount}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-gray-900 mb-1">
                    <span>Total</span>
                    <span>₹{currentTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-blue-900 mb-3">
                    <span>Grand total (all orders)</span>
                    <span>₹{(previousTotal + currentTotal).toFixed(2)}</span>
                  </div>
                  <button
                    onClick={handleFinalizeKOT}
                    disabled={processing || kotItems.length === 0}
                    className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer transition ${
                      processing || kotItems.length === 0
                        ? "bg-gray-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {processing ? "Processing..." : "Place Order"}
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}
      </div>

      {/* MOBILE SLIDE-UP ORDER PANEL */}
      {showKotDetails && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-50">
          <div className="bg-white w-full max-h-[90vh] rounded-t-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between border-b pb-3 mb-3">
              <h2 className="text-sm font-extrabold text-blue-900">
                Your Order · {selectedTable?.name}
              </h2>
              <button
                className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center cursor-pointer"
                onClick={() => setShowKotDetails(false)}
              >
                ✕
              </button>
            </div>

            {renderAlreadyOrdered()}

            <div className="flex-1 overflow-y-auto">
              {kotItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-gray-50 border border-gray-200 rounded-xl p-3 mb-2 flex justify-between items-center"
                >
                                    <div>
                    <span className="text-xs font-bold text-gray-900">{item.name}</span>
                    <div className="text-[11px] font-semibold text-emerald-700">
                      ₹{parseFloat(item.price || 0).toFixed(2)} × {item.quantity} = ₹
                      {(item.quantity * parseFloat(item.price || 0)).toFixed(2)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="w-7 h-7 bg-red-600 text-white rounded-lg font-extrabold cursor-pointer"
                      onClick={() => handleDecrease(item)}
                    >
                      -
                    </button>
                    <span className="font-extrabold text-xs">{item.quantity}</span>
                    <button
                      className="w-7 h-7 bg-emerald-600 text-white rounded-lg font-extrabold cursor-pointer"
                      onClick={() => handleIncrease(item)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t pt-3 mt-2">
                              <div className="flex justify-between text-xs font-bold text-blue-900 mb-3">
                <span>Grand total (all orders)</span>
                <span>₹{(previousTotal + currentTotal).toFixed(2)}</span>
              </div>
              <button
                onClick={handleFinalizeKOT}
                disabled={processing || kotItems.length === 0}
                className={`w-full py-3 rounded-xl text-xs font-extrabold text-white cursor-pointer transition ${
                  processing || kotItems.length === 0
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {processing ? "Processing..." : "Place Order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🔐 MOBILE + OTP POPUP */}
      {showOtpPopup && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 p-6 rounded-2xl w-80 shadow-2xl">
            <h2 className="text-xl font-extrabold text-center mb-4 text-blue-900">
              {otpSent ? "Enter OTP" : "Enter Your Details"}
            </h2>

            {!otpSent ? (
              <>
                {/* 1. NAME FIRST */}
                <input
                  type="text"
                  value={customerName}
                  maxLength={50}
                  autoFocus
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (nameError) setNameError("");
                  }}
                  placeholder="Your name"
                  className="w-full p-2.5 mb-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 text-center focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />
                {nameError && (
                  <p className="text-red-500 text-sm text-center mb-2">{nameError}</p>
                )}

                {/* 2. THEN MOBILE */}
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) =>
                    setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !otpLoading) {
                      e.preventDefault();
                      handleSendOtp();
                    }
                  }}
                  placeholder="10-digit mobile number"
                  className="w-full p-2.5 mb-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />
                {mobileError && (
                  <p className="text-red-500 text-sm text-center mb-2">{mobileError}</p>
                )}

                {/* 3. SEND OTP */}
                <button
                  onClick={handleSendOtp}
                  disabled={otpLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2.5 rounded-xl font-extrabold transition cursor-pointer"
                >
                  {otpLoading ? "Sending..." : "Send OTP"}
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-gray-500 text-center mb-3">
                  OTP sent to {mobileNumber}{" "}
                  <button
                    onClick={handleChangeMobile}
                    className="text-blue-600 underline ml-1 cursor-pointer"
                  >
                    Change
                  </button>
                </p>

               <input
                  type="tel"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => {                                          // NEW
                    if (e.key === "Enter" && !otpLoading && otp.length >= 4) { // NEW
                      e.preventDefault();                                      // NEW
                      handleVerifyOtp();                                       // NEW
                    }                                                          // NEW
                  }}                                                           // NEW
                  autoFocus                                                    // NEW (optional)
                  placeholder="Enter OTP"
                  className="w-full p-2.5 mb-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />

                {otpError && (
                  <p className="text-red-500 text-sm text-center mb-2">{otpError}</p>
                )}

                <button
                  onClick={handleVerifyOtp}
                  disabled={otpLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2.5 rounded-xl font-extrabold transition cursor-pointer"
                >
                  {otpLoading ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  disabled={resendIn > 0 || otpLoading}
                  onClick={handleSendOtp}
                  className="w-full text-xs text-blue-600 underline mt-3 disabled:text-gray-400"
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ✅ ORDER SUCCESS POPUP */}
      {showSuccessPopup && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 p-6 rounded-2xl w-80 shadow-2xl text-center">
            <h2 className="text-2xl font-extrabold text-emerald-600 mb-3">✅ Order Placed</h2>
            <p className="text-gray-700 mb-4">Your order has been placed successfully.</p>
            <button
                onClick={() => {
                setShowSuccessPopup(false);
                const t = lockedTable?.tableName;
                const r = String(urlRoom || lockedTable?.roomNo || "").trim();
                if (t) {
                  const qs = r ? `?room=${encodeURIComponent(r)}` : "";
                  navigate(
                    `/track-my-kots/${encodeURIComponent(clientCode)}/${encodeURIComponent(t)}${qs}`
                  );
                }
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-extrabold transition cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default SelfOrderByOtp;
