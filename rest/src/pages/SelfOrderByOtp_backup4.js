import React, { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import { FaTable, FaSearch } from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// A real seated table is named "Table ..." (Table 1a, Table 2b, etc.).
// Everything else in the `tables` list (Tiffins, Self Service, TakeAway,
// Zomato, Swiggy, or any future service type) reuses the same tables list
// but isn't an actual seat — so it should never show an Occupied/Available
// status.
const isSeatingTable = (tableName) =>
  /^table\b/i.test(String(tableName || "").trim());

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
  const searchRef = useRef(null);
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
  const DUMMY_OTP = "1234"; // TODO: replace with real SMS gateway send/verify calls
  const [verifiedMobile, setVerifiedMobile] = useState(""); // locked-in number once verified
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  const { clientCode } = useParams();
  const [branch, setBranch] = useState("");


    // Resolve this client's (currently single) branch automatically.
    // If you later support multiple branches per client, swap this for
    // a branch-picker screen or route to the per-table QR flow instead.
    useEffect(() => {
  const resolveBranch = async () => {
    try {
      // No condition = returns ALL branches in this tenant's own DB.
      // With one branch, take the first row's "name" column.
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

  const isValidMobile = (val) => /^[6-9]\d{9}$/.test(val.trim());

  const handleSendOtp = () => {
    setOtpError("");
    if (!isValidMobile(mobileNumber)) {
      setMobileError("Enter a valid 10-digit mobile number");
      return;
    }
    setMobileError("");
    setOtpSent(true);
  };

  const handleChangeMobile = () => {
    setOtpSent(false);
    setOtp("");
    setOtpError("");
  };

  const handleVerifyOtp = () => {
    if (otp === DUMMY_OTP) {
      setVerifiedMobile(mobileNumber.trim());
      setShowOtpPopup(false);
      setOtp("");
      setOtpError("");
    } else {
      setOtpError("Invalid OTP");
    }
  };

  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.focus();
    }
  }, [selectedCategory, selectedTable]);

  const fetchTables = async () => {
    try {
      const response = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get&condition=get_status_active_tables&branch=${branch}`
      );
      const data = await response.json();
      const mappedTables = data.map((t, idx) => ({  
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
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=get&condition=get_active_groups&branch=${branch}`
        );
        const data = await res.json();
        setCategories(data);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };
    fetchCategories();
  }, [branch]);

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get&condition=get_active_items&branch=${branch}`
        );
        const data = await res.json();
        setItems(data);
      } catch (error) {
        console.error("Error fetching items:", error);
      }
    };
    fetchItems();
  }, [branch]);

  useEffect(() => {
    fetchTables();
  }, [branch]);

  useEffect(() => {
    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`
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
  }, [branch]);

  /* 🔵 ALREADY ORDERED — fetch existing KOT items placed for this table */
  const fetchKotDetails = async (tableName) => {
    if (!tableName) {
      setPreviousOrders([]);
      return [];
    }

    setLoadingPreviousOrders(true);

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
          tableName
        )}&condition=branch&branch=${branch}`
      );

      const data = await res.json();

      const result =
        data?.status === "success" && Array.isArray(data.data)
          ? data.data
          : [];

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

  const filteredItems = searchTerm
    ? items.filter((item) =>
        item.item_name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : selectedCategory
    ? items.filter((item) => item.group === selectedCategory.item_name)
    : [];

  const handleSelectTable = (table) => {
    if (showOtpPopup) return;
    setSelectedTable(table);
    setSelectedCategory(null);
    setKotItems([]);
    setSearchTerm("");
    setSelectedItem(null);
    fetchKotDetails(table.name);
  };

  const handleBackToTables = () => {
    setSelectedTable(null);
    setPreviousOrders([]);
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
      const payload = kotItems.map((item) => ({
        table_name: selectedTable.name,
        item_name: item.name,
        item_qty: item.quantity,
        group_name: item.group_name,
        item_price: item.price,
        branch: branch,
        mobile: verifiedMobile,
        service_type_name: selectedTable.service_type_name || "Dine In",
      }));

      await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username || "self_order"}&branch=${branch}&order_ref=${orderRef}&mobile=${verifiedMobile}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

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
  const renderAlreadyOrdered = () => {
    if (!selectedTable) return null;
    if (!loadingPreviousOrders && previousOrders.length === 0) return null;

    return (
      <div className="bg-orange-50 border border-orange-300 rounded-lg p-3 mb-3">
        <div className="text-xs font-bold text-orange-900 mb-2">
          Already Ordered
        </div>

        {loadingPreviousOrders ? (
          <p className="text-xs text-orange-700">Loading...</p>
        ) : (
          <div className="max-h-32 overflow-y-auto space-y-1">
            {previousOrders.map((item, index) => (
              <div
                key={index}
                className="flex justify-between gap-2 bg-white border border-orange-200 rounded p-2"
              >
                <span className="text-xs font-medium text-blue-900">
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
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white text-blue-950 pb-48 md:pb-4 overflow-y-auto">
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-blue-100 px-4 py-3 shadow-sm">
        <h1 className="text-xl md:text-2xl font-bold text-center text-blue-900">
          {branchInfo?.name || "Company Name"}
        </h1>
        <p className="text-center text-xs text-blue-400">
          {branchInfo?.address || ""}
        </p>
      </div>

      {processing && (
        <div className="fixed inset-0 bg-white/90 flex items-center justify-center z-50">
          <div className="bg-blue-900 text-white px-6 py-4 rounded-lg shadow-lg text-center animate-pulse">
            <h2 className="text-xl font-bold mb-2">Processing...</h2>
            <p className="text-blue-200">Please wait a moment.</p>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-4 p-3">

        {/* Left Panel */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {!selectedTable ? (
            <>
              <h1 className="text-2xl font-bold text-blue-900">Select Table 🪑</h1>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 overflow-y-auto max-h-[80vh] pb-2">
                {tables.map((table) => {
                  const seatingTable = isSeatingTable(table.name);
                  const occupied = seatingTable && table.status !== "Available";

                  return (
                    <div
                      key={table.id}
                      className={`p-3 rounded-lg shadow-sm cursor-pointer text-center transition border ${
                        occupied
                          ? "bg-red-50 border-red-300 text-red-600"
                          : "bg-white border-blue-200 hover:bg-blue-50 text-blue-900"
                      }`}
                      onClick={() => handleSelectTable(table)}
                    >
                      <h2 className="text-sm font-semibold mb-1">{table.name}</h2>
                      <div className="flex justify-center mb-1">
                        <FaTable className="text-xl" />
                      </div>
                      {seatingTable && (
                        <p
                          className={`text-xs font-bold ${
                            occupied ? "text-red-600" : "text-emerald-600"
                          }`}
                        >
                          {table.status}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex flex-col md:flex-row gap-4">

              <div className="md:w-[200px] md:shrink-0 flex flex-col gap-2">
                <button
                  className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded w-full md:w-auto text-sm font-semibold transition"
                  onClick={handleBackToTables}
                >
                  ← Back to Tables
                </button>

                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-1 gap-2 overflow-x-auto md:overflow-y-auto md:max-h-[65vh] pb-1">
                  {categories.map((cat) => {
                    const count = items.filter(
                      (item) => item.group === cat.item_name
                    ).length;
                    return (
                      <button
                        key={cat.id}
                        className={`flex flex-col md:flex-row md:justify-between md:items-center items-center p-2 rounded text-sm font-semibold transition border ${
                          selectedCategory?.item_name === cat.item_name
                            ? "bg-blue-900 text-white border-blue-900"
                            : "bg-white text-blue-900 border-blue-200 hover:bg-blue-50"
                        }`}
                        onClick={() => handleSelectCategory(cat)}
                      >
                        <span>{cat.item_name}</span>
                        <span
                          className={`text-xs mt-1 md:mt-0 ${
                            selectedCategory?.item_name === cat.item_name
                              ? "text-blue-200"
                              : "text-blue-400"
                          }`}
                        >
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <div className="relative mb-3">
                  <input
                    ref={searchRef}
                    type="text"
                    placeholder="Search items..."
                    className="w-full pl-7 pr-2 p-2 rounded bg-white text-blue-950 border border-blue-200 focus:outline-none focus:ring-2 focus:ring-blue-300"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  <FaSearch className="absolute left-2 top-1/2 transform -translate-y-1/2 text-blue-300 text-sm" />
                </div>

                {/* 🔵 Already Ordered — mobile inline summary above item grid */}
                <div className="md:hidden">
                  {renderAlreadyOrdered()}
                </div>

                {kotItems.length > 0 && (
                  <div className="md:hidden mb-3">
                    <button
                      className="px-3 py-1 bg-orange-500 hover:bg-orange-600 text-white rounded w-full font-semibold"
                      onClick={() => setShowKotDetails(true)}
                    >
                      Show Order ({kotItems.reduce((acc, i) => acc + i.quantity, 0)} items - ₹
                      {kotItems
                        .reduce((acc, i) => acc + i.quantity * parseFloat(i.price || 0), 0)
                        .toFixed(2)})
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 overflow-y-auto max-h-[70vh] pb-2">
                  {filteredItems.map((item) => {
                    const isSelected = selectedItem === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col items-center justify-center p-2 rounded shadow-sm cursor-pointer transition min-h-[70px] border ${
                          isSelected
                            ? "bg-blue-900 text-white border-blue-900"
                            : "bg-white text-blue-900 border-blue-200 hover:bg-blue-50"
                        }`}
                        onClick={() => handleAddItem(item)}
                      >
                        <h3 className="font-semibold text-center text-sm">
                          {item.item_name}
                        </h3>
                        <span
                          className={`text-xs ${
                            isSelected ? "text-blue-200" : "text-blue-500"
                          }`}
                        >
                          ₹{parseFloat(item.item_price).toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Panel - KOT (desktop only) */}
        <div className="hidden md:block md:w-[340px] lg:w-[380px] shrink-0 bg-white border border-blue-200 p-4 rounded-lg shadow-sm h-fit max-h-[calc(100vh-100px)] overflow-y-auto sticky top-[90px]">
          <h2 className="text-xl font-bold mb-3 text-blue-900">
            {selectedTable ? `KOT - ${selectedTable.name}` : "KOT"}
          </h2>

          {/* 🔵 Already Ordered — desktop summary panel */}
          {renderAlreadyOrdered()}

          {kotItems.length === 0 ? (
            <p className="text-blue-400">No items added yet.</p>
          ) : (
            <>
              {kotItems.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between items-center mb-2 bg-blue-50 border border-blue-100 p-3 rounded"
                >
                  <span className="text-blue-900 font-medium">{item.name}</span>
                  <div className="flex items-center gap-2">
                    <button
                      className="px-2 bg-red-500 hover:bg-red-600 text-white rounded"
                      onClick={() => handleDecrease(item)}
                    >
                      -
                    </button>
                    <span className="text-blue-900 font-semibold">{item.quantity}</span>
                    <button
                      className="px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded"
                      onClick={() => handleIncrease(item)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
              <hr className="my-3 border-blue-100" />
              <div className="flex justify-between font-bold mb-3 text-blue-900">
                <span>Total Items:</span>
                <span>{kotItems.reduce((acc, i) => acc + i.quantity, 0)}</span>
              </div>
              <button
                onClick={handleFinalizeKOT}
                disabled={processing}
                className={`w-full px-4 py-2 font-bold rounded text-white transition ${
                  processing
                    ? "bg-gray-300 cursor-not-allowed"
                    : "bg-blue-900 hover:bg-blue-800"
                }`}
              >
                {processing ? "Processing..." : "Finalize & Print KOT"} ₹
                {kotItems
                  .reduce((acc, i) => acc + i.quantity * parseFloat(i.price || 0), 0)
                  .toFixed(2)}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Slide-Up KOT Panel */}
      {showKotDetails && (
        <div className="fixed inset-0 bg-black/40 flex flex-col justify-end z-50">
          <div className="bg-white border-t border-blue-200 p-4 rounded-t-2xl max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold text-blue-900">KOT Details</h2>
              <button
                className="text-blue-400 hover:text-blue-900"
                onClick={() => setShowKotDetails(false)}
              >
                ✕
              </button>
            </div>

            {/* 🔵 Already Ordered — mobile slide-up summary panel */}
            {renderAlreadyOrdered()}

            {kotItems.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center mb-2 bg-blue-50 border border-blue-100 p-3 rounded"
              >
                <span className="text-blue-900 font-medium">{item.name}</span>
                <div className="flex items-center gap-2">
                  <button
                    className="px-2 bg-red-500 hover:bg-red-600 text-white rounded"
                    onClick={() => handleDecrease(item)}
                  >
                    -
                  </button>
                  <span className="text-blue-900 font-semibold">{item.quantity}</span>
                  <button
                    className="px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded"
                    onClick={() => handleIncrease(item)}
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
            <hr className="my-3 border-blue-100" />
            <div className="flex justify-between font-bold mb-3 text-blue-900">
              <span>Total Items:</span>
              <span>{kotItems.reduce((acc, i) => acc + i.quantity, 0)}</span>
            </div>
            <button
              onClick={handleFinalizeKOT}
              disabled={processing}
              className={`w-full px-4 py-2 font-bold rounded text-white transition ${
                processing
                  ? "bg-gray-300 cursor-not-allowed"
                  : "bg-blue-900 hover:bg-blue-800"
              }`}
            >
              {processing ? "Processing..." : "Finalize & Print KOT"} ₹
              {kotItems
                .reduce((acc, i) => acc + i.quantity * parseFloat(i.price || 0), 0)
                .toFixed(2)}
            </button>
          </div>
        </div>
      )}

      {/* 🔐 MOBILE + OTP POPUP */}
      {showOtpPopup && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-white border border-blue-200 p-6 rounded-lg w-80 shadow-2xl">
            <h2 className="text-xl font-bold text-center mb-4 text-blue-900">
              {otpSent ? "Enter OTP" : "Verify Mobile Number"}
            </h2>

            {!otpSent ? (
              <>
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) =>
                    setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-digit mobile number"
                  className="w-full p-2 mb-2 rounded bg-white text-blue-950 border border-blue-200 text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                {mobileError && (
                  <p className="text-red-500 text-sm text-center mb-2">
                    {mobileError}
                  </p>
                )}
                <button
                  onClick={handleSendOtp}
                  className="w-full bg-blue-900 hover:bg-blue-800 text-white py-2 rounded font-bold transition"
                >
                  Send OTP
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-blue-400 text-center mb-3">
                  OTP sent to {mobileNumber}{" "}
                  <button
                    onClick={handleChangeMobile}
                    className="text-blue-600 underline ml-1"
                  >
                    Change
                  </button>
                </p>
                <input
                  type="password"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP"
                  className="w-full p-2 mb-2 rounded bg-white text-blue-950 border border-blue-200 text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                {otpError && (
                  <p className="text-red-500 text-sm text-center mb-2">
                    {otpError}
                  </p>
                )}
                <button
                  onClick={handleVerifyOtp}
                  className="w-full bg-blue-900 hover:bg-blue-800 text-white py-2 rounded font-bold transition"
                >
                  Verify OTP
                </button>
                <p className="text-xs text-blue-400 text-center mt-3">
                  Demo OTP: <b>1234</b>
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* ✅ ORDER SUCCESS POPUP */}
      {showSuccessPopup && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-white border border-blue-200 p-6 rounded-lg w-80 shadow-2xl text-center">
            <h2 className="text-2xl font-bold text-emerald-600 mb-3">
              ✅ Order Placed
            </h2>
            <p className="text-blue-800 mb-4">
              Your order has been placed successfully.
            </p>
            <button
              onClick={() => setShowSuccessPopup(false)}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded font-bold transition"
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