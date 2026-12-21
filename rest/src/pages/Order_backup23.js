import React, { useState, useEffect, useRef } from "react";
import { API_BASE, UPLOADS_BASE,PRINT_DIRECTLY } from "../api/config";
import Layout from "../components/Layout";
import { FaTable, FaSearch } from "react-icons/fa";
import { MdTableBar } from "react-icons/md";
import { useNavigate,useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext"; // ✅ import auth

function Orders() {
	const location = useLocation();
  const { username, branch, clientCode } = useAuth(); // ✅ get branch
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [items, setItems] = useState([]);
  const [kotItems, setKotItems] = useState([]);
  const [specialNotes, setSpecialNotes] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [shortcutTerm, setShortcutTerm] = useState(""); // New state for shortcut
  const [selectedItem, setSelectedItem] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [branchInfo, setBranchInfo] = useState(null); // ✅ store branch info
  const searchRef = useRef(null); // ✅ ref for search input
  const navigate = useNavigate();
  const [showKotDetails, setShowKotDetails] = useState(false);
  const [mobileKotOpen, setMobileKotOpen] = useState(false);
  const [serviceTypes, setServiceTypes] = useState([]);
const [selectedService, setSelectedService] = useState(null);

const handleBackToService = () => {
    // 1. Ask for confirmation if KOT has items
    if (kotItems.length > 0) {
      if (!window.confirm("Changing service type will clear current order. Continue?")) {
        return;
      }
    }
    
    // 2. Reset states
    setSelectedService(null);
    setKotItems([]);
    setSelectedTable(null);
    setSearchTerm("");
    setSelectedItem(null);
    setSelectedCategory(null);
  };

  const GROUP_IMAGE_BASE = `${UPLOADS_BASE.replace("/api", "")}/groups`;
  const ITEM_IMAGE_BASE = `${UPLOADS_BASE.replace("/api", "")}/items`;

  const generateOrderRef = () => {
    const now = new Date();

    const Y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const H = String(now.getHours()).padStart(2, "0");
    const i = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");

    const random = Math.floor(Math.random() * (100 - 10 + 1)) + 10; // 10–100

    return `${Y}${m}${d}${H}${i}${s}${random}`;
  };

  const orderRef = generateOrderRef();

  // ✅ Focus search input when category or table changes
  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.focus();
    }
  }, [selectedCategory, selectedTable]);
  
  // Add this inside your Orders component
// ✅ Corrected Auto-Select logic
// Update the useEffect in Orders.js
useEffect(() => {
  // Only auto-select if there is a specific value in autoSelectTable
  if (tables.length > 0 && location.state?.autoSelectTable) {
    const targetTableName = location.state.autoSelectTable;
    const tableToSelect = tables.find(t => t.name === targetTableName);
    
    if (tableToSelect) {
      handleSelectTable(tableToSelect);
      // Clean up the history state so it's gone
      window.history.replaceState({}, document.title);
    }
  } else if (location.state && Object.keys(location.state).length === 0) {
    // If state exists but is empty {}, explicitly reset the table selection
    setSelectedTable(null);
  }
}, [tables, location.state]);
  
  
  // ✅ Fetch Service Types
useEffect(() => {
  const fetchServiceTypes = async () => {
    try {
      const res = await fetch(`${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=service_types&client_code=${clientCode}`);
      const data = await res.json();
      setServiceTypes(data);
      
      // Auto-select for "Normal Flow" (service_type_show == 0)
      if (branchInfo?.service_type_show === "0" && data.length > 0) {
        setSelectedService([]);
      }
    } catch (error) { console.error("Error fetching service types:", error); }
  };
  if (clientCode && branchInfo) fetchServiceTypes();
}, [clientCode, branchInfo]);
  

const handleServiceSelect = (service) => {
  setSelectedService(service);
  
  // Reset previous selections
  setSelectedTable(null);
  setKotItems([]);
  setSearchTerm("");
  
  // Crucial: Manually trigger the table fetch with the new service
  // Note: Since fetchTables relies on 'selectedService' via state, 
  // you might need to call it after the state has updated or pass the service directly.
};

  // ✅ Fetch tables
const fetchTables = async () => {
    try {
      // If branch setting is ON but no service is selected, don't fetch tables yet
      if (branchInfo?.service_type_show === "1" && !selectedService) {
        setTables([]);
        return;
      }

      let url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get&condition=get_status_active_tables&branch=${branch}`;
      
      // Conditionally append service_type_name
      if (branchInfo?.service_type_show === "1" && selectedService) {
        url += `&service_type_name=${encodeURIComponent(selectedService.name)}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (Array.isArray(data)) {
        const mappedTables = data.map((t, idx) => ({
          id: idx + 1,
          name: t.table_name,
          seats: 4,
          status: t.table_booked_status === "1" ? "Occupied" : "Available",
        }));
        setTables(mappedTables);
      } else {
        setTables([]);
      }
    } catch (error) { 
      console.error("Error fetching tables:", error); 
      setTables([]);
    }
  };
  
  

  // ✅ Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=get&condition=get_active_groups&branch=${branch}`,
        );
        const data = await res.json();
        setCategories(data);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };
    fetchCategories();
  }, [branch]);

  // ✅ Fetch items
// ✅ Fetch items based on branch configuration
useEffect(() => {
  const fetchItems = async () => {
    // Ensure we have the branch loaded and we have determined if service type is needed
    if (!branch || !branchInfo) return;

    // If service_type_show is 1, wait until the user selects a service type
    if (branchInfo.service_type_show === "1" && !selectedService) return;

    try {
      setProcessing(true);
      let url = "";

      if (branchInfo.service_type_show === "1") {
        // --- API call for Service Type enabled ---
        url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get_active_items&condition=get_active_items&branch=${branch}&service_type_name=${encodeURIComponent(selectedService.name)}`;
      } else {
        // --- Existing API call (Normal Flow) ---
        url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get&condition=get_active_items&branch=${branch}`;
      }

      const res = await fetch(url);
      const data = await res.json();
      
      // Ensure we always set an array to prevent "filter is not a function"
      setItems(Array.isArray(data) ? data : []);
      setProcessing(false);
    } catch (error) {
      console.error("Error fetching items:", error);
      setItems([]);
      setProcessing(false);
    }
  };

  fetchItems();
}, [branch, selectedService, branchInfo]);

  // ✅ Fetch tables on mount
useEffect(() => {
  if (selectedService) {
    fetchTables();
  }
}, [selectedService]);

  // ✅ Fetch branch info for printing
  useEffect(() => {
    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`,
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

  const showImages = branchInfo?.groups_items_icons === "1";

    // ✅ Updated Filtered Items logic
      const filteredItems = items.filter((item) => {
    // 1. Category Filter: Must match if a category is selected
    const matchesCategory = selectedCategory 
      ? item.group === selectedCategory.item_name 
      : true;

    // 2. Search Logic: 
    // If user is typing in Name box, filter by name. 
    // If user is typing in Shortcut box, filter by shortcut.
    // If both are empty, show all items (or only items in selected category).
    const matchesName = searchTerm 
      ? item.item_name.toLowerCase().includes(searchTerm.toLowerCase()) 
      : false;

    const matchesShortcut = shortcutTerm 
      ? item.short_cut?.toLowerCase().includes(shortcutTerm.toLowerCase()) 
      : false;

    // If neither box is used, show everything (or by category). 
    // If either box is used, show items that match the active search.
    if (!searchTerm && !shortcutTerm) {
      return matchesCategory;
    }

    return matchesCategory && (matchesName || matchesShortcut);
  });

  // ----------------- KOT Functions -----------------
  const handleSelectTable = (table) => {
    setSelectedTable(table);
    setSelectedCategory(null);
    setKotItems([]);
    setSearchTerm("");
    setSelectedItem(null);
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
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i,
        ),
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
        remark_prod: "",
      }
      ]);
    }

    // ✅ Clear search & focus back to input
    setSearchTerm("");
    if (searchRef.current) {
      searchRef.current.focus();
    }
  };

  const handleIncrease = (item) => {
    setKotItems(
      kotItems.map((i) =>
        i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i,
      ),
    );
  };

  const handleDecrease = (item) => {
    setKotItems(
      kotItems
        .map((i) => (i.id === item.id ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0),
    );
  };


  const fetchSpecialNotes = async (itemName) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=special_notes&branch=${branch}&item_name=${encodeURIComponent(itemName)}`
      );

      const data = await res.json();

      setSpecialNotes((prev) => ({
        ...prev,
        [itemName]: Array.isArray(data) ? data : [],
      }));
    } catch (err) {
      console.error(err);
    }
  };

const isSubmitting = useRef(false);
  
 const handleFinalizeKOT = async () => {
    if (isSubmitting.current || processing) return;
    if (!selectedTable || kotItems.length === 0) {
      alert("Select table and add items first!");
      return;
    }

    isSubmitting.current = true;
    setProcessing(true);

    try {
      const payload = kotItems.map((item) => ({
        table_name: selectedTable.name,
        item_name: item.name,
        item_qty: item.quantity,
        group_name: item.group_name,
        item_price: item.price,
        remark_prod: item.remark_prod || "",
        branch: branch,
        service_type_name: selectedService?.name
      }));

      console.log("KOT PAYLOAD", payload);

      // 1️⃣ Send request to insert KOT
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username}&branch=${branch}&order_ref=${orderRef}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      
      const result = await res.json();

      // 🛑 2️⃣ VERIFY SERVER STATUS BEFORE PRINTING
      if (!result || result.status !== "success") {
        alert("Server error: Failed to save KOT into database. Please try again.");
        setProcessing(false);
        isSubmitting.current = false;
        return; // Stop execution, do not print or clear UI if failed
      }

      // 3️⃣ FETCH day_srno using order_ref (Now safe because DB confirmed success)
      const srRes = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${orderRef}`
      );
      const srData = await srRes.json();
      const daySrNo = srData?.[0]?.day_srno || "—";

      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const dateTimeStr = `${dd}/${mm}/${yyyy} ${timeStr}`;

      const printContent = `
      <html>
        <head>
          <title>KOT - ${selectedTable.name}</title>
          <style>
            body { font-family: monospace; padding: 10px; width: 300px; color: #000; font-size: 20px; }
            .circle {
              width: 50px;
              height: 50px;
              border: 2px solid #000;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 26px;
              margin: 0 auto 10px auto;
              font-weight: bold;
            }
            h2 { text-align: center; margin-bottom: 5px; font-size: 28px; }
            h3 { text-align: center; margin-bottom: 10px; font-size: 18px; }
            ul { list-style: none; padding: 0; }
            li { margin-bottom: 6px; font-size: 26px; font-weight: bold; }
            .datetime { text-align: center; font-size: 16px; margin-bottom: 8px; }
          </style>
        </head>
        <body>
          <div class="circle">${daySrNo}</div>
          <h2 style="display:none;">${branchInfo?.name || "Branch Name"}</h2>
          <h3 style="display:none;">${branchInfo?.address || "Branch Address"}</h3>
          <h2>KOT - ${selectedTable.name}</h2>
          <div class="datetime">${dateTimeStr}</div>
          <ul>
            ${kotItems.map((i) => `<li>${i.quantity} x ${i.name} ${ i.remark_prod ? `<br><small>Remark: ${i.remark_prod}</small>`: ""} </li>`).join("")}
          </ul>
          <p style="text-align:center;">Thank you! Serve promptly.</p>
        </body>
      </html>
    `;

      const newWindow = window.open("", "_blank");
      if (!newWindow) {
        alert("Popup blocked! Please allow popups for this site to print KOTs.");
        setProcessing(false);
        isSubmitting.current = false;
        return;
      }

      newWindow.document.write(printContent);
      newWindow.document.close();

      newWindow.onload = () => {
        newWindow.focus();
        newWindow.print();
        newWindow.onafterprint = () => {
          try { newWindow.close(); } catch {}
        };

        setTimeout(() => {
          try { newWindow.close(); } catch {}
          setSelectedTable(null);
          setSelectedCategory(null);
          setKotItems([]);
          setSearchTerm("");
          setSelectedItem(null);
          fetchTables();
          setProcessing(false);
          isSubmitting.current = false;
          navigate("/checkout", { 
            state: { 
              table: {
                table_id: selectedTable.table_id || selectedTable.id,
                table_name: selectedTable.name
              } 
            } 
          });
        }, 2000);
      };

      fetchTables();
    } catch (error) {
      console.error("Error sending KOT to server:", error);
      alert("Network error! Could not save KOT. Please check your connection.");
      setProcessing(false);
      isSubmitting.current = false;
    }
  };

  const handleWifiPrint = async () => {
    const activeClientCode = clientCode || localStorage.getItem("clientCode");
    
    if (isSubmitting.current || processing) return;
    if (!selectedTable || kotItems.length === 0) {
      alert("Select table and add items first!");
      return;
    }

    isSubmitting.current = true;
    setProcessing(true);

    try {
      const payload = kotItems.map((item) => ({
        table_name: selectedTable.name,
        item_name: item.name,
        item_qty: item.quantity,
        group_name: item.group_name,
        item_price: item.price,
        remark_prod: item.remark_prod,
        branch: branch,
        service_type_name: selectedService?.name
      }));

      // 1️⃣ Save KOT
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username}&branch=${branch}&order_ref=${orderRef}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await res.json();

      // 🛑 2️⃣ VERIFY SERVER STATUS BEFORE WIFI TRIGGER
      if (!result || result.status !== "success") {
        alert("Server error: Failed to save KOT via WiFi. Please try again.");
        setProcessing(false);
        isSubmitting.current = false;
        return;
      }

      // 3️⃣ Get day_srno
      const srRes = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${orderRef}`
      );
      const srData = await srRes.json();
      const daySrNo = srData?.[0]?.day_srno || "—";

      // ✅ 4️⃣ CALL WIFI PRINT API (POPUP)
      const printUrl = `${PRINT_DIRECTLY}?order_ref=${orderRef}&client_code=${activeClientCode}&printer_ip=${branchInfo.printer_ip}`;
      const printWindow = window.open(printUrl, "_blank");

      setTimeout(() => {
        try { printWindow.close(); } catch {}
      }, 2000);

      // ✅ Reset UI 
      setSelectedTable(null);
      setSelectedCategory(null);
      setKotItems([]);
      setSearchTerm("");
      setSelectedItem(null);
      fetchTables();
      setProcessing(false);
      isSubmitting.current = false;

      navigate("/checkout", { 
        state: { 
          table: {
            table_id: selectedTable.table_id || selectedTable.id,
            table_name: selectedTable.name
          } 
        } 
      });

    } catch (error) {
      console.error("WiFi Print Error:", error);
      alert("Network error! Could not execute WiFi print.");
      setProcessing(false);
      isSubmitting.current = false;
    }
  };

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-br from-black via-blue-950 to-black text-white flex flex-col md:flex-row gap-4 p-3 relative pb-48 md:pb-4 overflow-y-auto">
        {processing && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-50">
            <div className="bg-blue-950 text-white px-6 py-4 rounded-lg shadow-lg text-center animate-pulse">
              <h2 className="text-xl font-bold mb-2">Processing...</h2>
              <p className="text-gray-300">Please wait a moment.</p>
            </div>
          </div>
        )}
	

        {/* Left Panel */}
        <div className="w-full">
		{branchInfo?.service_type_show === "1" && !selectedService && !selectedTable && (
		    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {serviceTypes.map((s) => (
        <button
          key={s.id}
          onClick={() => setSelectedService(s)}
          className={`p-4 rounded-lg shadow cursor-pointer text-center transition border ${
            selectedService?.id === s.id
              ? "bg-blue-600 border-white text-white"
              : "bg-blue-950 hover:bg-blue-900 text-white border-transparent"
          }`}
        >
          <h2 className="text-sm font-semibold">{s.name}</h2>
        </button>
      ))}
    </div>
	)}
	
	{branchInfo?.service_type_show === "1" && selectedService && (
    <button onClick={handleBackToService} className="...">Change Service</button>
  )}
          {!selectedTable ? (
            <>
              <h1 className="text-2xl font-bold mb-4"></h1>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 overflow-y-auto max-h-[80vh] pb-2">
                {tables.map((table) => (
                  <div
                    key={table.id}
                    className={`p-3 rounded-lg shadow cursor-pointer text-center transition ${
                      table.status === "Available"
                        ? "bg-blue-950 hover:bg-blue-900 text-white"
                        : "bg-black/80 border border-red-500 text-red-300"
                    }`}
                    onClick={() => handleSelectTable(table)}
                  >
                    <h2 className="text-sm font-semibold mb-1">{table.name}</h2>
                    <div className="flex justify-center mb-1">
                      <MdTableBar className="text-2xl" />
                    </div>
                    <p
                      className={`text-xs font-medium ${
                        table.status === "Available"
                          ? "text-green-400"
                          : "text-red-400"
                      }`}
                    >
                      {table.status}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
<h1>&nbsp;</h1>

              {/* Categories */}
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-1 overflow-x-auto max-h-[150px] pb-1">
  {categories
    // Add this filter block:
    .filter((cat) => {
      const count = items.filter((item) => item.group === cat.item_name).length;
      return count > 0;
    })
    // Then map through the filtered results:
    .map((cat) => {
      // Re-calculate count for the display (or store it in a variable above)
      const count = items.filter((item) => item.group === cat.item_name).length;
      return (
        <button
          key={cat.id}
          onClick={() => handleSelectCategory(cat)}
          className={`flex flex-col rounded transition border ${
            selectedCategory?.item_name === cat.item_name
              ? "border-blue-500 ring-2 ring-blue-500"
              : "border-gray-700 hover:border-blue-400"
          } ${showImages ? "h-[120px] w-[100px]" : "h-[60px] w-[100px]"}`}
        >
          {/* IMAGE — ONLY IF ENABLED */}
          {showImages && (
            <div className="h-[70%] w-full bg-black/30 flex items-center justify-center p-2">
              {cat.icon && (
                <img
                  src={`${GROUP_IMAGE_BASE}/${cat.icon}`}
                  alt={cat.item_name}
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>
          )}

          {/* TEXT */}
          <div
            className={`w-full flex flex-col items-center justify-center ${
              showImages ? "h-[30%] bg-blue-950" : "h-full bg-blue-950 py-2"
            }`}
          >
            <span className="text-xs text-white truncate w-full text-center">
              {cat.item_name}
            </span>
            <span className="text-[10px] text-gray-300">
              ({count})
            </span>
          </div>
        </button>
      );
    })}
</div>

             {/* Dual Search Boxes */}
              <div className="flex gap-2 mb-3">
                {/* Search by Name */}
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Search by Name"
                    className="w-full pl-9 pr-2 p-2 rounded bg-black/70 text-white border border-gray-700"
                    value={searchTerm}
                    // ✅ REPLACE YOUR CURRENT onChange HERE:
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setShortcutTerm(""); // Clears the other box
                    }}
                  />
                  <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm" />
                </div>

                {/* Search by Shortcut */}
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Search by Shortcut and enter"
                    className="w-full pl-9 pr-2 p-2 rounded bg-black/70 text-white border border-gray-700"
                    value={shortcutTerm}
                    // ✅ REPLACE YOUR CURRENT onChange HERE:
                    onChange={(e) => {
                      setShortcutTerm(e.target.value);
                      setSearchTerm(""); // Clears the other box
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && filteredItems.length >= 1) {
                        e.preventDefault();
                        handleAddItem(filteredItems[0]);
                        setShortcutTerm("");
                      }
                    }}
                  />
                  <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm" />
                </div>
              </div>


              {kotItems.length > 0 && (
                <div className="md:hidden">
                  <button
                    className="px-3 py-1 bg-orange-700 rounded hover:bg-orange-800 w-full md:w-auto"
                    onClick={() => setShowKotDetails(true)}
                  >
                    Show Order (
                    {kotItems.reduce((acc, i) => acc + i.quantity, 0)} items - ₹
                    {kotItems
                      .reduce(
                        (acc, i) => acc + i.quantity * parseFloat(i.price || 0),
                        0,
                      )
                      .toFixed(2)}
                    )
                  </button>
                </div>
              )}

              {/* Items */}
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-1.5 overflow-y-auto max-h-[300px] pb-2">
                {filteredItems.map((item) => {
                  const isSelected = selectedItem === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleAddItem(item)}
                      className={`flex flex-col rounded-lg cursor-pointer transition border
    ${
      isSelected
        ? "border-blue-500 ring-2 ring-blue-500 bg-black"
        : "border-gray-700 bg-blue-950 hover:border-blue-400"
    }
    ${showImages ? "h-[112px] w-[96px]" : "h-[72px] w-[96px]"}
  `}
                    >
                      {/* IMAGE — ONLY IF ENABLED */}
                      {showImages && (
                        <div className="h-[75px] w-full bg-black/30 flex items-center justify-center p-1">
                          {item.item_img && (
                            <img
                              src={`${ITEM_IMAGE_BASE}/${item.item_img}`}
                              alt={item.item_name}
                              className="max-w-full max-h-full object-contain"
                            />
                          )}
                        </div>
                      )}

                      {/* TEXT */}
                      <div
                        className={`flex-1 w-full flex flex-col items-center justify-center px-1 text-center
      ${!showImages && "py-2"}
    `}
                      >
                        <span className="text-xs font-semibold leading-tight line-clamp-2 text-white">
                          {item.item_name}
                        </span>
                        <span className="text-[11px] text-green-400">
                          ₹{parseFloat(item.item_price).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Right Panel - KOT */}
        <div className="hidden md:block w-2/5 bg-black/70 p-4 rounded-lg shadow-md h-fit max-h-[calc(100vh-50px)] overflow-y-auto">
          <h2 className="text-xl font-bold mb-3">
  {selectedTable 
    ? `KOT - ${selectedTable.name} ${selectedService ? `(${selectedService.name})` : ""}` 
    : "KOT"}
</h2>
          {kotItems.length === 0 ? (
            <p className="text-gray-300">No items added yet.</p>
          ) : (
            <>
              {kotItems.map((item) => (
              <div
                key={item.id}
                className="mb-2 bg-blue-950/70 p-3 rounded"
              >
                <div className="flex justify-between items-center">
                  <span>{item.name}</span>

                  <div className="flex items-center gap-2">
                    <button
                      className="px-2 bg-red-600 rounded"
                      onClick={() => handleDecrease(item)}
                    >
                      -
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      className="px-2 bg-green-600 rounded"
                      onClick={() => handleIncrease(item)}
                    >
                      +
                    </button>
                  </div>
                </div>


                <div className="mt-2">
                  <button
                    onClick={() => {
                      fetchSpecialNotes(item.name);

                      setKotItems(
                        kotItems.map((i) =>
                          i.id === item.id
                            ? { ...i, showRemark: !i.showRemark }
                            : i
                        )
                      );
                    }}
                    className="text-xs text-yellow-400"
                  >
                    {item.showRemark ? "Hide Remark" : "+ Remark"}
                  </button>

                  {item.showRemark && (
                    <>
                      <input
                        list={`notes-${item.id}`}
                        type="text"
                        placeholder="Enter remark"
                        value={item.remark_prod || ""}
                        onChange={(e) =>
                          setKotItems(
                            kotItems.map((i) =>
                              i.id === item.id
                                ? { ...i, remark_prod: e.target.value }
                                : i
                            )
                          )
                        }
                        className="w-full mt-2 p-2 bg-black border border-gray-600 rounded"
                      />

                      <datalist id={`notes-${item.id}`}>
                        {(specialNotes[item.name] || []).map((note) => (
                          <option key={note.id} value={note.note} />
                        ))}
                      </datalist>
                    </>
                  )}
                </div>

                
              </div>
            ))}
              <hr className="my-3 border-gray-600" />
              <div className="flex justify-between font-bold mb-3">
                <span>Total Items:</span>
                <span>{kotItems.reduce((acc, i) => acc + i.quantity, 0)}</span>
              </div>
{branchInfo?.wifi_print === "1" && (	
  <button
    onClick={handleWifiPrint}
  // Disable if already processing OR no items added
  disabled={processing || kotItems.length === 0}
   className={`w-full px-4 py-2 font-bold rounded mb-2 ${
    (processing || kotItems.length === 0) 
      ? "bg-gray-600 cursor-not-allowed" 
      : "bg-green-700 hover:bg-green-800"
  }`}
>
  {processing ? "Sending..." : "🖨️ WiFi Print"}
  </button>
)}
              <button
                onClick={handleFinalizeKOT}
                disabled={processing || kotItems.length === 0}
                className={`w-full px-4 py-2 font-bold rounded ${
                  processing
                    ? "bg-gray-600 cursor-not-allowed"
                    : "bg-blue-700 hover:bg-blue-800"
                }`}
              >
                {processing ? "Processing..." : "Finalize & Print KOT"} ₹
                {kotItems
                  .reduce(
                    (acc, i) => acc + i.quantity * parseFloat(i.price || 0),
                    0,
                  )
                  .toFixed(2)}
              </button>
            </>
          )}
        </div>

        {/* Mobile Slide-Up KOT Panel */}
        {showKotDetails && (
          <div className="fixed inset-0 bg-black/80 flex flex-col justify-end z-50">
            <div className="bg-gray-900 p-4 rounded-t-2xl max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-lg font-bold">
    {selectedTable 
    ? `KOT - ${selectedTable.name} ${selectedService ? `(${selectedService.name})` : ""}` 
    : "KOT"}
  </h2>
                <button
                  className="text-gray-300 hover:text-white"
                  onClick={() => setShowKotDetails(false)}
                >
                  ✕
                </button>
              </div>
              {kotItems.map((item) => (
              <div
                key={item.id}
                className="mb-2 bg-blue-950/70 p-3 rounded"
              >
                <div className="flex justify-between items-center">
                  <span>{item.name}</span>

                  <div className="flex items-center gap-2">
                    <button
                      className="px-2 bg-red-600 rounded"
                      onClick={() => handleDecrease(item)}
                    >
                      -
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      className="px-2 bg-green-600 rounded"
                      onClick={() => handleIncrease(item)}
                    >
                      +
                    </button>
                  </div>
                </div>

               <input
                  list={`mobile-notes-${item.id}`}
                  type="text"
                  placeholder=" "
                  value={item.remark_prod || ""}
                  onFocus={() => fetchSpecialNotes(item.name)}
                  onChange={(e) =>
                    setKotItems(
                      kotItems.map((i) =>
                        i.id === item.id
                          ? { ...i, remark_prod: e.target.value }
                          : i
                      )
                    )
                  }
                  className="w-full mt-2 p-2 rounded bg-black border border-gray-600 text-white text-sm"
                />

                <datalist id={`mobile-notes-${item.id}`}>
                  {(specialNotes[item.name] || []).map((note) => (
                    <option key={note.id} value={note.note} />
                  ))}
                </datalist>


              </div>
            ))}
              <hr className="my-3 border-gray-600" />
              <div className="flex justify-between font-bold mb-3">
                <span>Total Items:</span>
                <span>{kotItems.reduce((acc, i) => acc + i.quantity, 0)}</span>
              </div>
			  {branchInfo?.wifi_print === "1" && (
			  <button
  onClick={handleWifiPrint}
  disabled={processing || kotItems.length === 0}
  className={`w-full px-4 py-2 font-bold rounded mb-2 ${
    processing ? "bg-gray-600 cursor-not-allowed" : "bg-green-700 hover:bg-green-800"
  }`}
>
  🖨️ WiFi Print
</button>
)}
              <button
                onClick={handleFinalizeKOT}
                disabled={processing || kotItems.length === 0}
                className={`w-full px-4 py-2 font-bold rounded ${
                  processing
                    ? "bg-gray-600 cursor-not-allowed"
                    : "bg-blue-700 hover:bg-blue-800"
                }`}
              >
                {processing ? "Processing..." : "Finalize & Print KOT"} ₹
                {kotItems
                  .reduce(
                    (acc, i) => acc + i.quantity * parseFloat(i.price || 0),
                    0,
                  )
                  .toFixed(2)}
              </button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default Orders;