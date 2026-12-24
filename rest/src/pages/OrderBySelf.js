import React, { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import { FaSearch, FaTable } from "react-icons/fa";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import OtpGate from "../components/OtpGate";

function OrderBySelf() {
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [items, setItems] = useState([]);
  const [kotItems, setKotItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [fadeOut, setFadeOut] = useState(false);

  // ✅ NEW: items already ordered (active KOT) for this table
  const [previousOrders, setPreviousOrders] = useState([]);
  const [loadingPreviousOrders, setLoadingPreviousOrders] = useState(false);

  const navigate = useNavigate();
  const { clientCode, tableName } = useParams();

  // Verified customer (name, mobile, OTP token). Kept so a refresh does not ask again.
  const AUTH_KEY = `selfOrderAuth:${clientCode}`;
  const LOCK_KEY = `selfOrderTableLock:${clientCode}`; // same key as SelfOrderByOtp

  const readStore = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };

  const [auth, setAuth] = useState(() => {
    // sessionStorage lasts only for this tab: a new scan or new tab asks again
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(AUTH_KEY));
    } catch {}
    return saved?.name && saved?.mobile && saved?.token
      ? { name: saved.name, mobile: saved.mobile, token: saved.token }
      : null;
  });

  const handleVerified = (data) => {
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(data));
    setAuth(data);
  };

  const clearAuth = () => {
    sessionStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(LOCK_KEY);
    setAuth(null);
  };

  // ✅ service type carried by the table QR (?service=...)
const [searchParams] = useSearchParams();
  const serviceParam = searchParams.get("service") || "";
const urlRoom = (searchParams.get("room") || searchParams.get("room_no") || "").trim();
  const displayTableName = selectedTable?.name || tableName || "";
  const displayRoomLabel = urlRoom ? `ROOM ${urlRoom}` : "";
  const sameSvc = (a, b) =>
    String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

  const [branch, setBranch] = useState("");
  const [activeServiceTypes, setActiveServiceTypes] = useState(null); // null = not loaded yet
  const searchRef = useRef(null); // ✅ reference for the search box

  const [showKotDetails, setShowKotDetails] = useState(false);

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

    // ✅ Resolve the branch that owns THIS table, by looking up the table
  // row itself rather than guessing "the" branch. This stays correct
  // even once this client has multiple branches.
  useEffect(() => {
    const resolveBranchFromTable = async () => {
      try {
      const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=tables&transac=get&client_code=${encodeURIComponent(
      clientCode
    )}`
      );
        const data = await res.json();
        console.log("DEBUG all tables for client:", data);
        console.log("DEBUG looking for tableName:", tableName);
        if (Array.isArray(data)) {
          // match on table name AND service type (if the QR carried one)
          const sameName = data.filter(
            (t) =>
              (t.table_name || "").toLowerCase() ===
              (tableName || "").toLowerCase()
          );
          const match =
            (serviceParam &&
              sameName.find((t) => sameSvc(t.service_type_name, serviceParam))) ||
            sameName[0];
          console.log("DEBUG matched table row:", match);
          if (match) {
            setBranch(match.branch);
          } else {
            console.error(`No table named "${tableName}" found for this client.`);
          }
        }
      } catch (err) {
        console.error("Error resolving branch from table:", err);
      }
    };
    if (clientCode && tableName) resolveBranchFromTable();
  }, [clientCode, tableName, serviceParam]);

  // ✅ Fetch tables for this branch
  const fetchTables = async () => {
    if (!branch) return;
    try {
      console.log("DEBUG fetchTables using branch:", branch);
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get&condition=get_status_active_tables&branch=${encodeURIComponent(
          branch
        )}&client_code=${encodeURIComponent(clientCode)}`
      );
      const data = await response.json();
      console.log("DEBUG active tables response:", data);

       const mappedTables = data
        .map((t, idx) => ({
          id: idx + 1,
          name: t.table_name,
          seats: 4,
          status: t.table_booked_status === "1" ? "Occupied" : "Available",
          service_type_name: t.service_type_name || "Dine In",
        }))
        .filter((tbl) => {
          if (!activeServiceTypes) return true;
          return activeServiceTypes.has(
            String(tbl.service_type_name || "").trim().toLowerCase()
          );
        });
      setTables(mappedTables);
     // ✅ Auto-select table if matched (name + service type) and service type is ON
      if (tableName) {
        if (
          serviceParam &&
          activeServiceTypes &&
          !activeServiceTypes.has(String(serviceParam).trim().toLowerCase())
        ) {
          setSelectedTable(null);
          return;
        }
        const sameName = mappedTables.filter(
          (tbl) => tbl.name.toLowerCase() === tableName.toLowerCase()
        );
        const match =
          (serviceParam &&
            sameName.find((tbl) => sameSvc(tbl.service_type_name, serviceParam))) ||
          sameName[0];
        if (match) setSelectedTable(match);
        else setSelectedTable(null);
      }
      
    } catch (error) {
      console.error("Error fetching tables:", error);
    }
  };

  // ✅ NEW: fetch items already ordered (active KOT) for this table
  const fetchPreviousOrders = async (name) => {
    if (!name || !branch) {
      setPreviousOrders([]);
      return;
    }

    setLoadingPreviousOrders(true);

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
          name
        )}&condition=branch&branch=${encodeURIComponent(
          branch
        )}&client_code=${encodeURIComponent(clientCode)}`
      );
      const data = await res.json();
      console.log("DEBUG already-ordered KOT response:", data);

      const list =
        data?.status === "success" && Array.isArray(data.data)
          ? data.data
          : Array.isArray(data)
          ? data
          : [];

      setPreviousOrders(list);
    } catch (error) {
      console.error("Error fetching already-ordered items:", error);
      setPreviousOrders([]);
    } finally {
      setLoadingPreviousOrders(false);
    }
  };

  // ✅ Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      if (!branch) return;
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=get&condition=get_active_groups&branch=${encodeURIComponent(
            branch
          )}&client_code=${encodeURIComponent(clientCode)}`
        );
        const data = await res.json();
        setCategories(data);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };
    fetchCategories();
  }, [branch, clientCode]);

  // ✅ Fetch items
  useEffect(() => {
    const fetchItems = async () => {
      if (!branch) return;
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get&condition=get_active_items&branch=${encodeURIComponent(
            branch
          )}&client_code=${encodeURIComponent(clientCode)}`
        );
        const data = await res.json();
        setItems(data);
      } catch (error) {
        console.error("Error fetching items:", error);
      }
    };
    fetchItems();
  }, [branch, clientCode]);

  // ✅ Fetch service types and keep only those with online_order_status === 1 (ON)
  useEffect(() => {
    const fetchActiveServiceTypes = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=get&client_code=${encodeURIComponent(
            clientCode || ""
          )}`
        );
        const data = await res.json();
        if (Array.isArray(data)) {
          const enabledNames = new Set(
            data
              .filter((st) => Number(st.online_order_status ?? 1) === 1)
              .map((st) => String(st.name || "").trim().toLowerCase())
          );
          setActiveServiceTypes(enabledNames);
        }
      } catch (error) {
        console.error("Error fetching service types:", error);
      }
    };
    fetchActiveServiceTypes();
  }, [clientCode]);

  // ✅ Fetch tables when branch resolves or params change
  useEffect(() => {
    fetchTables();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch, clientCode, tableName, serviceParam, activeServiceTypes]);

    // ✅ NEW: load already-ordered items once the table is known
  useEffect(() => {
    if (selectedTable?.name && branch) {
      fetchPreviousOrders(selectedTable.name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTable?.name, branch]);

    // remember that this table had active orders
  const hadActiveOrders = useRef(false);
  useEffect(() => {
    if (previousOrders.length > 0) hadActiveOrders.current = true;
  }, [previousOrders]);

  // after checkout the table has no active items: release it and show all tables
  useEffect(() => {
    if (!selectedTable?.name || !branch) return;

    const checkTableSettled = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
            selectedTable.name
          )}&condition=branch&branch=${encodeURIComponent(
            branch
          )}&client_code=${encodeURIComponent(clientCode)}`
        );
        const data = await res.json();
        if (data?.status !== "success" || !Array.isArray(data.data)) return;

        if (
          data.data.length === 0 &&
          hadActiveOrders.current &&
          kotItems.length === 0
        ) {
          try {
            localStorage.removeItem(LOCK_KEY);
            sessionStorage.removeItem(AUTH_KEY);
          } catch {}
          const qs = urlRoom ? `?room=${encodeURIComponent(urlRoom)}` : "";
          navigate(`/order-page/${encodeURIComponent(clientCode)}${qs}`, {
            replace: true,
          });
        }
      } catch (e) {
        console.error("Error checking settled table:", e);
      }
    };

    const interval = setInterval(checkTableSettled, 10000);
    window.addEventListener("focus", checkTableSettled);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkTableSettled);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTable?.name, branch, kotItems.length]);

  // ✅ Auto focus search box when category changes
  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.focus();
    }
  }, [selectedCategory]);

  // ✅ Filter items
  const filteredItems = searchTerm
    ? items.filter((item) =>
        item.item_name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : selectedCategory
    ? items.filter((item) => item.group === selectedCategory.item_name)
    : [];

  // ----------------- KOT Functions -----------------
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

    // ✅ Clear search and refocus cursor in search box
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

    // Same rule as SelfOrderByOtp: someone else's occupied table cannot be ordered
    const lock = readStore(LOCK_KEY);
    const isMine =
      lock?.mobile === auth.mobile && sameSvc(lock?.tableName, selectedTable.name);
    if (
      !isMine &&
      /^table\b/i.test(selectedTable.name.trim()) &&
      selectedTable.status !== "Available"
    ) {
      alert("This table is already occupied.");
      return;
    }

    try {
const payload = kotItems.map((item) => ({
        table_name: selectedTable.name,
        item_name: item.name,
        item_qty: item.quantity,
        group_name: item.group_name,
        item_price: item.price,
        branch: branch,
        service_type_name: selectedTable.service_type_name || "Dine In",
        room_no: urlRoom || "",
        mobile: auth.mobile,
        customer_name: auth.name,
        is_online_order: 1,
        order_type: "online",
      }));

      setProcessing(true);

      const orderRef = generateOrderRef();
      const roomQuery = urlRoom ? `&room_no=${encodeURIComponent(urlRoom)}` : "";

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&source=self_order&self_order=1&is_self_order=1&order_type=online&mobile=${auth.mobile}&customer_name=${encodeURIComponent(auth.name)}&otp_token=${auth.token}&username=self_order&branch=${encodeURIComponent(
          branch
        )}&order_ref=${orderRef}&service_type_name=${encodeURIComponent(
          selectedTable.service_type_name || "Dine In"
        )}&client_code=${encodeURIComponent(clientCode)}${roomQuery}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const result = await res.json();

      if (result.status !== "success") {
        if (/otp/i.test(result.message || "")) clearAuth(); // expired: verify again
        alert("Could not place order: " + (result.message || "please try again"));
        setProcessing(false);
        return;
      }

      localStorage.setItem(
        LOCK_KEY,
        JSON.stringify({
          tableName: selectedTable.name,
          serviceType: selectedTable.service_type_name || "Dine In",
          roomNo: urlRoom,
          ...auth,
        })
      );

      // ✅ Reset UI
      setSelectedCategory(null);
      setKotItems([]);
      setSearchTerm("");
      setSelectedItem(null);
      fetchTables();
      fetchPreviousOrders(selectedTable.name); // ✅ NEW: refresh already-ordered list

      // ✅ Success toast animation
      setSuccessMessage("Order placed successfully!");
      setFadeOut(false);
      setTimeout(() => setFadeOut(true), 1000);
      setTimeout(() => {
        setProcessing(false);
        setSuccessMessage("");
       const qs = urlRoom ? `?room=${encodeURIComponent(urlRoom)}` : "";
        navigate(
          `/track-my-kots/${encodeURIComponent(clientCode)}/${encodeURIComponent(selectedTable.name)}${qs}`
        );
      }, 2000);
    } catch (error) {
      console.error("Error sending KOT to server:", error);
      setProcessing(false);
    }
  };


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


  // ✅ NEW: "Already Ordered" panel (used on desktop, mobile inline and mobile slide-up)
    const renderAlreadyOrdered = () => {
    if (!loadingPreviousOrders && previousOrders.length === 0) return null;

    return (
      <div className="bg-orange-50 border border-orange-300 rounded-xl p-3 mb-3 shrink-0">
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
  
  if (!auth) {
    return <OtpGate clientCode={clientCode} onVerified={handleVerified} />;
  }

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">

      {/* Processing Overlay */}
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

      {/* Success Toast */}
      {successMessage && (
        <div
          className={`fixed top-4 right-4 z-[100] bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-extrabold transition-opacity duration-700 ${
            fadeOut ? "opacity-0" : "opacity-100"
          }`}
        >
          {successMessage}
        </div>
      )}

      {selectedTable ? (
        <>
{/* TOP BAR */}
          <div className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FaTable className="text-emerald-700 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide leading-none">
                  {urlRoom ? "Your Table & Room" : "Your Table"}
                </div>
                <div className="text-sm font-black text-gray-900 truncate">
                  {displayTableName}
                  {displayRoomLabel ? ` · ${displayRoomLabel}` : ""}
                </div>
                <div className="text-xs font-semibold text-gray-500 truncate">
                  {auth.name} · {auth.mobile}
                </div>
              </div>
            </div>
            <button
              className="shrink-0 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs md:text-sm font-extrabold transition cursor-pointer shadow-sm"
              onClick={() => {
                const qs = urlRoom ? `?room=${encodeURIComponent(urlRoom)}` : "";
                navigate(
                  `/track-my-kots/${encodeURIComponent(clientCode)}/${encodeURIComponent(selectedTable.name)}${qs}`
                );
              }}
            >
              Track My Order
            </button>
          </div>

          <div className="p-3 md:p-5">
            <div className="max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)_350px] gap-3">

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
                        className={`shrink-0 xl:w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left border cursor-pointer ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-700"
                            : "bg-gray-50 text-gray-800 border-gray-200 hover:bg-emerald-50"
                        }`}
                        onClick={() => handleSelectCategory(cat)}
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

                {/* ✅ NEW: Already Ordered — mobile inline summary above item grid */}
                <div className="xl:hidden">{renderAlreadyOrdered()}</div>

                {kotItems.length > 0 && (
                  <div className="xl:hidden mb-3">
                    <button
                      className="px-3 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg w-full text-xs font-extrabold cursor-pointer"
                      onClick={() => setShowKotDetails(true)}
                    >
                     Show Order · {currentCount} {currentCount === 1 ? "Item" : "Items"} · ₹{currentTotal.toFixed(2)}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-[70vh] overflow-y-auto">
                  {filteredItems.map((item) => {
                    const isSelected = selectedItem === item.id;
                    return (
                      <button
                        key={item.id}
                        className={`text-left rounded-xl border overflow-hidden bg-white shadow-sm transition cursor-pointer p-2 min-h-[70px] flex flex-col justify-center ${
                          isSelected
                            ? "border-emerald-600 ring-2 ring-emerald-200"
                            : "border-gray-200 hover:border-emerald-400"
                        }`}
                        onClick={() => handleAddItem(item)}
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

                {/* ✅ NEW: Already Ordered — desktop */}
                {renderAlreadyOrdered()}

                <div className="flex items-center justify-between border-b border-gray-200 pb-2 mb-2 shrink-0">
                  <h3 className="text-sm font-extrabold text-blue-900">
                    Your Order
                  </h3>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-1 rounded-full font-bold">
                    {kotItems.reduce((acc, i) => acc + i.quantity, 0)} items
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {kotItems.length === 0 ? (
                    <p className="text-xs text-gray-500 py-8 text-center">
                      No items added yet.
                    </p>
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
                    {processing ? "Processing..." : "Finalize & Track Order"}
                  </button>
                </div>
              </div>

            </div>
          </div>
        </>
      ) : (
        <div className="min-h-screen flex items-center justify-center">
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 text-center">
            <h2 className="text-lg font-extrabold text-red-600">
              Invalid or unavailable table: {tableName}
            </h2>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up KOT Panel */}
      {showKotDetails && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-50">
          <div className="bg-white w-full max-h-[90vh] rounded-t-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between border-b pb-3 mb-3">
              <h2 className="text-sm font-extrabold text-blue-900">
                Your Order
              </h2>
              <button
                className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center cursor-pointer"
                onClick={() => setShowKotDetails(false)}
              >
                ✕
              </button>
            </div>

            {/* ✅ NEW: Already Ordered — mobile slide-up */}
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
                    <span className="font-extrabold text-xs">
                      {item.quantity}
                    </span>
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
              <div className="flex justify-between text-xs font-bold text-gray-500 mb-1">
                <span>Total Items</span>
                <span>{currentCount}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold mb-1">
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
                className={`w-full py-3 rounded-xl text-xs font-extrabold text-white cursor-pointer transition ${
                  processing || kotItems.length === 0
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {processing ? "Processing..." : "Finalize & Track Order"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default OrderBySelf;
