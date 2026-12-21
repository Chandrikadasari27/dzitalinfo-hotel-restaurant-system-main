import React, { useState, useEffect, useRef } from "react";
import { API_BASE, UPLOADS_BASE, PRINT_DIRECTLY } from "../api/config";
import Layout from "../components/Layout";
import { FaSearch } from "react-icons/fa";
import { MdTableBar } from "react-icons/md";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Orders() {
  const location = useLocation();
  const { username, branch, clientCode, loginType } = useAuth();
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [items, setItems] = useState([]);
  const [kotItems, setKotItems] = useState([]);
  const [specialNotes, setSpecialNotes] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [shortcutTerm, setShortcutTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [branchInfo, setBranchInfo] = useState(null);
  const searchRef = useRef(null);
  const navigate = useNavigate();
  const [showKotDetails, setShowKotDetails] = useState(false);
  const [serviceTypes, setServiceTypes] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [previousOrders, setPreviousOrders] = useState([]);
  const [tableSummary, setTableSummary] = useState({});
  const [currentTime, setCurrentTime] = useState(new Date());

  // Modal state for occupied table action selection
  const [tableActionModal, setTableActionModal] = useState({ show: false, table: null });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleBackToService = () => {
    if (kotItems.length > 0) {
      if (!window.confirm("Changing service type will clear current order. Continue?")) {
        return;
      }
    }
    setSelectedService(null);
    setKotItems([]);
    setSelectedTable(null);
    setSearchTerm("");
    setSelectedItem(null);
    setSelectedCategory(null);
    setPreviousOrders([]);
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
    const random = Math.floor(Math.random() * (100 - 10 + 1)) + 10;
    return `${Y}${m}${d}${H}${i}${s}${random}`;
  };

  const orderRef = generateOrderRef();

  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.focus();
    }
  }, [selectedCategory, selectedTable]);

  // Handle autoSelectTable or top navbar "Take Away" click routing
  useEffect(() => {
    if (tables.length > 0 && location.state?.autoSelectTable) {
      const targetTableName = location.state.autoSelectTable;
      const tableToSelect = tables.find(t => t.name.trim().toLowerCase() === targetTableName.trim().toLowerCase());
      
      if (tableToSelect) {
        if (targetTableName.trim().toLowerCase() === "take away") {
          setSelectedTable(tableToSelect);
        } else {
          if (tableToSelect.status !== "Available") {
            setTableActionModal({ show: true, table: tableToSelect });
          } else {
            setSelectedTable(tableToSelect);
          }
        }
        window.history.replaceState({}, document.title);
      }
    } else if (location.state && Object.keys(location.state).length === 0) {
      setSelectedTable(null);
    }
  }, [tables, location.state]);

  // Fetch service types and handle "Take Away" navbar routing auto-selection
  useEffect(() => {
    const fetchServiceTypes = async () => {
      try {
        const res = await fetch(`${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=service_types&client_code=${clientCode}`);
        const data = await res.json();
        const sTypes = Array.isArray(data) ? data : [];
        setServiceTypes(sTypes);
        
        // Check if user clicked "Take Away" from navbar layout
        const isNavbarTakeAway = location.state?.autoSelectTable?.trim().toLowerCase() === "take away";

        if (isNavbarTakeAway) {
          // Find "Dine In" or a similar standard service type, or fallback to the first available service type
          const dineInService = sTypes.find(s => s.name.trim().toLowerCase() === "dine in" || s.name.trim().toLowerCase() === "normal") || sTypes[0];
          if (dineInService) {
            setSelectedService(dineInService);
          }
        } else if (branchInfo?.service_type_show === "0" && sTypes.length > 0) {
          setSelectedService(sTypes[0]);
        }
      } catch (error) { console.error("Error fetching service types:", error); }
    };
    if (clientCode && branchInfo) fetchServiceTypes();
  }, [clientCode, branchInfo, location.state]);

  const fetchTables = async () => {
    try {
      if (branchInfo?.service_type_show === "1" && !selectedService) {
        setTables([]);
        return;
      }

      let url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get&condition=get_status_active_tables&branch=${branch}`;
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

        const occupiedTables = mappedTables.filter(t => t.status === "Occupied");
        const summaries = {};
        for (const tbl of occupiedTables) {
          try {
            const kotRes = await fetch(
              `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(tbl.name)}&condition=branch&branch=${branch}`
            );
            const kotData = await kotRes.json();
            if (kotData?.status === "success" && Array.isArray(kotData.data) && kotData.data.length > 0) {
              const itemsList = kotData.data;
              let firstTime = itemsList[0].kot_time || itemsList[0].created_at || null;
              
              let totalVal = itemsList.reduce((sum, item) => {
                const price = Number(item.item_taxable_price || item.item_price || 0);
                const qty = Number(item.item_qty || 0);
                return sum + (price * qty);
              }, 0);

              summaries[tbl.name] = {
                firstTime,
                totalVal
              };
            }
          } catch (err) {
            console.error(`Error fetching summary for ${tbl.name}:`, err);
          }
        }
        setTableSummary(summaries);
      } else {
        setTables([]);
      }
    } catch (error) { 
      console.error("Error fetching tables:", error); 
      setTables([]);
    }
  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=get&condition=get_active_groups&branch=${branch}`,
        );
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };
    fetchCategories();
  }, [branch]);

  useEffect(() => {
    const fetchItems = async () => {
      if (!branch || !branchInfo) return;
      if (branchInfo.service_type_show === "1" && !selectedService) return;

      try {
        setProcessing(true);
        let url = "";

        if (branchInfo.service_type_show === "1") {
          url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get_active_items&condition=get_active_items&branch=${branch}&service_type_name=${encodeURIComponent(selectedService.name)}`;
        } else {
          url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=items&transac=get&condition=get_active_items&branch=${branch}`;
        }

        const res = await fetch(url);
        const data = await res.json();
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

  useEffect(() => {
    if (selectedService || branchInfo?.service_type_show === "0") {
      fetchTables();
    }
  }, [selectedService, branchInfo]);

  useEffect(() => {
    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`,
        );
        const data = await res.json();
        if (data && data.length > 0) {
          setBranchInfo(data[0]);
          if (data[0].service_type_show === "0") {
            setSelectedService({ name: "Normal" });
          }
        }
      } catch (error) {
        console.error("Error fetching branch info:", error);
      }
    };
    fetchBranchInfo();
  }, [branch]);

  useEffect(() => {
    const fetchPreviousTableOrders = async () => {
      if (!selectedTable) {
        setPreviousOrders([]);
        return;
      }
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(selectedTable.name)}&condition=branch&branch=${branch}`
        );
        const data = await res.json();
        if (data?.status === "success" && Array.isArray(data.data)) {
          setPreviousOrders(data.data);
        } else {
          setPreviousOrders([]);
        }
      } catch (e) {
        console.error("Error fetching previous table orders:", e);
        setPreviousOrders([]);
      }
    };

    fetchPreviousTableOrders();
  }, [selectedTable, branch]);

  const showImages = branchInfo?.groups_items_icons === "1";

  const filteredItems = items.filter((item) => {
    const matchesCategory = selectedCategory 
      ? item.group === selectedCategory.item_name 
      : true;

    const matchesName = searchTerm 
      ? item.item_name.toLowerCase().includes(searchTerm.toLowerCase()) 
      : false;

    const matchesShortcut = shortcutTerm 
      ? item.short_cut?.toLowerCase().includes(shortcutTerm.toLowerCase()) 
      : false;

    if (!searchTerm && !shortcutTerm) {
      return matchesCategory;
    }

    return matchesCategory && (matchesName || matchesShortcut);
  });

  const handleTableClick = (table) => {
    const isOccupied = table.status !== "Available";
    if (isOccupied) {
      setTableActionModal({ show: true, table });
    } else {
      setSelectedTable(table);
      setSelectedCategory(null);
      setKotItems([]);
      setSearchTerm("");
      setSelectedItem(null);
    }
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

  const handleBluetoothPrint = async () => {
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
        service_type_name: selectedService?.name || ""
      }));

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username}&branch=${branch}&order_ref=${orderRef}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await res.json();

      if (!result || result.status !== "success") {
        alert("Server error: Failed to save KOT via Bluetooth. Please try again.");
        setProcessing(false);
        isSubmitting.current = false;
        return;
      }

      const srRes = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${orderRef}`
      );
      const srData = await srRes.json();
      const daySrNo = srData?.[0]?.day_srno || "—";

      const lineSeparator = "--------------------------------\n";
      let printText = `       ${branchInfo?.name || "RESTAURANT"}       \n`;
      if (branchInfo?.address) printText += `     ${branchInfo.address}\n`;
      printText += lineSeparator;
      printText += `TOKEN: [ ${daySrNo} ]\n`;
      printText += `TABLE: ${selectedTable.name}\n`;
      printText += `DATE:  ${new Date().toLocaleString()}\n`;
      printText += lineSeparator;
      printText += `QTY   ITEM NAME          REMARK\n`;
      printText += lineSeparator;

      kotItems.forEach((i) => {
        const qtyStr = String(i.quantity || 1).padEnd(5, " ");
        const nameStr = String(i.name || "").padEnd(18, " ");
        const remarkStr = i.remark_prod ? `(${i.remark_prod})` : "";
        printText += `${qtyStr} ${nameStr} ${remarkStr}\n`;
      });

      printText += lineSeparator;
      printText += `   Thank you! Serve promptly.   \n\n\n`;

      const rawBtUrl = `rawbt:?text=${encodeURIComponent(printText)}`;
      window.location.href = rawBtUrl;

      setTimeout(() => {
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
      }, 1500);

    } catch (error) {
      console.error("Bluetooth Print Error:", error);
      alert("Network error! Could not execute Bluetooth print.");
      setProcessing(false);
      isSubmitting.current = false;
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
        service_type_name: selectedService?.name || ""
      }));

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username}&branch=${branch}&order_ref=${orderRef}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      
      const result = await res.json();

      if (!result || result.status !== "success") {
        alert("Server error: Failed to save KOT into database. Please try again.");
        setProcessing(false);
        isSubmitting.current = false;
        return;
      }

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
              width: 50px; height: 50px; border: 2px solid #000; border-radius: 50%;
              display: flex; align-items: center; justify-content: center; font-size: 26px;
              margin: 0 auto 10px auto; font-weight: bold;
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
        service_type_name: selectedService?.name || ""
      }));

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username}&branch=${branch}&order_ref=${orderRef}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await res.json();

      if (!result || result.status !== "success") {
        alert("Server error: Failed to save KOT via WiFi. Please try again.");
        setProcessing(false);
        isSubmitting.current = false;
        return;
      }

      const printUrl = `${PRINT_DIRECTLY}?order_ref=${orderRef}&client_code=${activeClientCode}&printer_ip=${branchInfo.printer_ip}`;
      const printWindow = window.open(printUrl, "_blank");

      setTimeout(() => {
        try { printWindow.close(); } catch {}
      }, 2000);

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
      <div className="h-[calc(100vh-64px)] bg-gray-100 text-gray-900 flex flex-col lg:flex-row gap-3 p-3 relative overflow-y-auto lg:overflow-hidden">
        {processing && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50">
            <div className="bg-white text-gray-800 px-6 py-4 rounded-lg shadow-xl text-center border border-gray-200">
              <h2 className="text-xl font-bold mb-2">Processing...</h2>
              <p className="text-gray-600">Please wait a moment.</p>
            </div>
          </div>
        )}

        {/* ============ COLUMN 1: TABLES ============ */}
        {/* Mobile: compact, capped-height strip with its own scroll so a long table
            list can't push the categories/items below the fold. Desktop (lg:): the
            original full-height vertical panel. */}
        <div className="w-full lg:w-64 shrink-0 flex flex-col gap-2 bg-white rounded-xl shadow-sm border border-gray-200 p-3 max-h-64 lg:max-h-full lg:overflow-hidden">
          <h2 className="text-sm font-bold text-blue-900 border-b border-gray-200 pb-2 shrink-0">Tables</h2>

          {branchInfo?.service_type_show === "1" && !selectedService && (
            <div className="flex flex-row flex-wrap lg:flex-col gap-2 overflow-y-auto">
              {serviceTypes.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedService(s)}
                  className="p-3 rounded-lg shadow-sm cursor-pointer text-left transition border bg-white hover:bg-blue-50 text-blue-900 border-gray-200 font-semibold lg:w-full"
                >
                  <span className="text-sm">{s.name}</span>
                </button>
              ))}
            </div>
          )}

          {branchInfo?.service_type_show === "1" && selectedService && (
            <div className="flex flex-row lg:flex-col items-center lg:items-stretch gap-2 lg:gap-1.5 bg-blue-50 p-2.5 rounded-lg border border-blue-200 mb-1 shrink-0">
              <span className="text-xs font-semibold text-blue-900 flex-1 lg:flex-none">Service: {selectedService.name}</span>
              <button
                onClick={handleBackToService}
                className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-[10px] rounded font-medium shadow-xs w-fit shrink-0"
              >
                Change Service
              </button>
            </div>
          )}

          {(branchInfo?.service_type_show !== "1" || selectedService) && (
            <div className="flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto lg:flex-1 pb-1 lg:pb-0 lg:pr-1">
              {tables.map((table) => {
                const isOccupied = table.status !== "Available";
                const summary = tableSummary[table.name];
                const isSelected = selectedTable?.id === table.id;

                return (
                  <div
                    key={table.id}
                    onClick={() => handleTableClick(table)}
                    className={`p-2.5 rounded-lg shadow-xs cursor-pointer transition border flex items-center justify-between gap-2 shrink-0 w-40 lg:w-auto ${
                      isSelected
                        ? "border-blue-600 ring-2 ring-blue-600 bg-blue-50"
                        : !isOccupied
                        ? "bg-white hover:bg-blue-50 text-gray-900 border-gray-200"
                        : "bg-red-50 border-red-400 text-red-950 ring-1 ring-red-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MdTableBar className="text-lg text-blue-800 shrink-0" />
                      <span className="text-xs font-bold truncate">{table.name}</span>
                    </div>

                    {!isOccupied ? (
                      <span className="text-[9px] font-bold text-green-600 uppercase shrink-0">Available</span>
                    ) : (
                      <div className="bg-red-600 text-white px-1.5 py-0.5 rounded shrink-0 text-right">
                        <p className="text-[8px] font-black uppercase leading-none">Occupied</p>
                        {summary?.firstTime && (
                          <p className="text-[9px] font-semibold leading-none mt-0.5 opacity-95">
                            In: {summary.firstTime}
                          </p>
                        )}
                        {summary?.totalVal !== undefined && (
                          <p className="text-[9px] font-extrabold leading-none mt-0.5 text-yellow-200">
                            ₹{summary.totalVal.toFixed(2)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ============ COLUMN 2: CATEGORIES + ITEMS ============ */}
        <div className="flex-1 min-w-0 flex flex-col gap-3 lg:max-h-full lg:overflow-hidden">
          {!selectedTable ? (
            <div className="flex-1 flex items-center justify-center bg-white rounded-xl border border-gray-200 shadow-sm">
              <p className="text-gray-400 text-sm font-medium">Select a table to start an order</p>
            </div>
          ) : (
            <>
              <div className="flex justify-between items-center bg-white p-3 rounded-xl shadow-xs border border-gray-200 shrink-0">
                <h2 className="text-base font-bold text-blue-900">
                  Table: {selectedTable.name} {selectedService ? `· ${selectedService.name}` : ""}
                </h2>
              </div>

              {/* overflow/min-h are lg-only: on mobile this row must be allowed to
                  grow to its natural content height so the page-level scroll
                  (added above) can reach everything instead of it being clipped */}
              <div className="flex-1 lg:min-h-0 flex flex-col lg:flex-row gap-3 overflow-visible lg:overflow-hidden">
                {/* Categories — horizontal scrolling chip row on mobile so it doesn't
                    eat vertical space needed for the item grid; the original full
                    vertical column returns at lg: */}
                <div className="w-full lg:w-48 shrink-0 bg-white rounded-xl shadow-xs border border-gray-200 p-2 flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto">
                  <button
                    onClick={() => handleSelectCategory(null)}
                    className={`shrink-0 lg:w-full flex items-center gap-1.5 lg:justify-between px-3 py-2 rounded-lg text-left transition border whitespace-nowrap ${
                      !selectedCategory
                        ? "border-blue-600 ring-1 ring-blue-600 bg-blue-50 text-blue-900"
                        : "border-gray-200 lg:border-transparent hover:bg-gray-50 text-gray-800"
                    }`}
                  >
                    <span className="text-xs font-semibold">All Items</span>
                    <span className="text-[10px] text-gray-500">({items.length})</span>
                  </button>

                  {categories
                    .filter((cat) => items.filter((item) => item.group === cat.item_name).length > 0)
                    .map((cat) => {
                      const count = items.filter((item) => item.group === cat.item_name).length;
                      const isActive = selectedCategory?.item_name === cat.item_name;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => handleSelectCategory(cat)}
                          className={`shrink-0 lg:w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition border whitespace-nowrap ${
                            isActive
                              ? "border-blue-600 ring-1 ring-blue-600 bg-blue-50 text-blue-900"
                              : "border-gray-200 lg:border-transparent hover:bg-gray-50 text-gray-800"
                          }`}
                        >
                          {showImages && cat.icon && (
                            <img
                              src={`${GROUP_IMAGE_BASE}/${cat.icon}`}
                              alt={cat.item_name}
                              className="w-6 h-6 object-contain shrink-0"
                            />
                          )}
                          <span className="text-xs font-semibold lg:truncate lg:flex-1">{cat.item_name}</span>
                          <span className="text-[10px] text-gray-500 shrink-0">({count})</span>
                        </button>
                      );
                    })}
                </div>

                {/* Search + Items grid */}
                <div className="flex-1 min-w-0 flex flex-col gap-2 bg-white rounded-xl shadow-xs border border-gray-200 p-3 lg:overflow-hidden">
                  <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        ref={searchRef}
                        placeholder="Search by Name"
                        className="w-full pl-9 pr-2 p-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 shadow-xs text-sm"
                        value={searchTerm}
                        onChange={(e) => {
                          setSearchTerm(e.target.value);
                          setShortcutTerm("");
                        }}
                      />
                      <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm" />
                    </div>

                    <div className="relative flex-1">
                      <input
                        type="text"
                        placeholder="Search by Shortcut"
                        className="w-full pl-9 pr-2 p-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 shadow-xs text-sm"
                        value={shortcutTerm}
                        onChange={(e) => {
                          setShortcutTerm(e.target.value);
                          setSearchTerm("");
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
                    <div className="lg:hidden shrink-0">
                      <button
                        className="px-3 py-2 bg-orange-600 text-white rounded-lg shadow-sm hover:bg-orange-700 w-full text-sm font-bold"
                        onClick={() => setShowKotDetails(true)}
                      >
                        Show Order ({kotItems.reduce((acc, i) => acc + i.quantity, 0)} items - ₹
                        {kotItems
                          .reduce((acc, i) => acc + i.quantity * parseFloat(i.price || 0), 0)
                          .toFixed(2)})
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-1.5 overflow-y-auto flex-1 pb-2">
                    {filteredItems.map((item) => {
                      const isSelected = selectedItem === item.id;
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleAddItem(item)}
                          className={`flex flex-col rounded-lg cursor-pointer transition border bg-white shadow-xs overflow-hidden
                            ${
                              isSelected
                                ? "border-blue-600 ring-2 ring-blue-600"
                                : "border-gray-200 hover:border-blue-400"
                            }
                            ${showImages ? "h-[110px]" : "h-[70px]"}
                          `}
                        >
                          {showImages && (
                            <div className="h-[70px] w-full bg-gray-50 flex items-center justify-center p-1">
                              {item.item_img && (
                                <img
                                  src={`${ITEM_IMAGE_BASE}/${item.item_img}`}
                                  alt={item.item_name}
                                  className="max-w-full max-h-full object-contain"
                                />
                              )}
                            </div>
                          )}

                          <div className={`flex-1 w-full flex flex-col items-center justify-center px-1 text-center bg-white ${!showImages && "py-2"}`}>
                            <span className="text-xs font-semibold leading-tight text-gray-900 break-words w-full">
                              {item.item_name}
                            </span>
                            <span className="text-[11px] text-green-700 font-bold mt-0.5">
                              ₹{parseFloat(item.item_price).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ============ COLUMN 3: KOT DETAILS (Desktop) ============ */}
        <div className="hidden lg:flex w-96 shrink-0 bg-white p-4 rounded-xl shadow-md border border-gray-200 flex-col gap-3 max-h-full overflow-y-auto">
          {selectedTable && previousOrders.length > 0 && (
            <div className="bg-amber-100 border-2 border-amber-400 p-3.5 rounded-xl shadow-sm shrink-0">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 mb-2 flex items-center justify-between">
                <span>🔥 Active KOTs for {selectedTable.name}</span>
              </h3>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {previousOrders.map((prev, pIdx) => (
                  <div key={pIdx} className="flex justify-between items-center text-xs text-amber-950 bg-white/80 p-2 rounded-lg border border-amber-200 font-semibold shadow-xs">
                    <span className="text-gray-900">{prev.item_name} {prev.remark_prod ? `(${prev.remark_prod})` : ""}</span>
                    <span className="bg-amber-600 text-white px-2 py-0.5 rounded-md font-bold text-xs">Qty: {prev.item_qty}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col min-h-0 flex-1">
            <h2 className="text-lg font-bold mb-3 text-blue-900 border-b border-gray-200 pb-2 shrink-0">
              {selectedTable 
                ? `Current KOT - ${selectedTable.name}` 
                : "KOT Summary"}
            </h2>
            {kotItems.length === 0 ? (
              <p className="text-gray-500 text-sm">No items added yet for current KOT.</p>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto min-h-0">
                  {kotItems.map((item) => (
                    <div key={item.id} className="mb-2 bg-gray-50 p-3 rounded-lg border border-gray-200">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-800">{item.name}</span>
                        <div className="flex items-center gap-2">
                          <button
                            className="w-6 h-6 bg-red-600 text-white rounded font-bold text-xs flex items-center justify-center hover:bg-red-700"
                            onClick={() => handleDecrease(item)}
                          >
                            -
                          </button>
                          <span className="font-bold text-sm w-5 text-center">{item.quantity}</span>
                          <button
                            className="w-6 h-6 bg-green-600 text-white rounded font-bold text-xs flex items-center justify-center hover:bg-green-700"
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
                                i.id === item.id ? { ...i, showRemark: !i.showRemark } : i
                              )
                            );
                          }}
                          className="text-xs text-blue-600 font-semibold hover:underline"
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
                                    i.id === item.id ? { ...i, remark_prod: e.target.value } : i
                                  )
                                )
                              }
                              className="w-full mt-2 p-1.5 bg-white border border-gray-300 rounded text-xs text-gray-900"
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
                </div>

                <div className="shrink-0 flex flex-col gap-2">
                  <hr className="my-1 border-gray-200" />
                  <div className="flex justify-between font-bold text-sm text-gray-800">
                    <span>Total Items:</span>
                    <span>{kotItems.reduce((acc, i) => acc + i.quantity, 0)}</span>
                  </div>

                  {branchInfo?.wifi_print === "1" && (  
                    <button
                      onClick={handleWifiPrint}
                      disabled={processing || kotItems.length === 0}
                      className={`w-full px-4 py-2 font-bold rounded-lg text-sm text-white shadow-sm ${
                        (processing || kotItems.length === 0) 
                          ? "bg-gray-400 cursor-not-allowed" 
                          : "bg-green-600 hover:bg-green-700"
                      }`}
                    >
                      {processing ? "Sending..." : "🖨️ WiFi Print"}
                    </button>
                  )}

                  {(branchInfo?.bluetooth_print === "1" || branchInfo?.bluetooth_print === 1) && (
                    <button
                      onClick={handleBluetoothPrint}
                      disabled={processing || kotItems.length === 0}
                      className={`w-full px-4 py-2 font-bold rounded-lg text-sm text-white shadow-sm ${
                        (processing || kotItems.length === 0)
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-amber-600 hover:bg-amber-700"
                      }`}
                    >
                      📶 Bluetooth Print
                    </button>
                  )}

                  <button
                    onClick={handleFinalizeKOT}
                    disabled={processing || kotItems.length === 0}
                    className={`w-full px-4 py-2 font-bold rounded-lg text-sm text-white shadow-sm ${
                      (processing || kotItems.length === 0)
                        ? "bg-gray-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {processing ? "Processing..." : "Finalize & Print KOT"} ₹
                    {kotItems
                      .reduce((acc, i) => acc + i.quantity * parseFloat(i.price || 0), 0)
                      .toFixed(2)}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ============ OCCUPIED TABLE ACTION MODAL ============ */}
        {tableActionModal.show && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white border border-gray-200 p-6 rounded-2xl w-full max-w-sm shadow-2xl text-gray-900 text-center">
              <h3 className="text-lg font-bold text-blue-900 mb-2">
                Table {tableActionModal.table?.name} is Occupied
              </h3>
              <p className="text-xs text-gray-600 mb-6 font-medium">
                Choose an action for this active table:
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => {
                    const tbl = tableActionModal.table;
                    setTableActionModal({ show: false, table: null });
                    setSelectedTable(tbl);
                    setSelectedCategory(null);
                    setKotItems([]);
                    setSearchTerm("");
                    setSelectedItem(null);
                  }}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-sm transition-colors"
                >
                  ➕ Order Again (Add KOT)
                </button>

                {/* Pre-Bill option inside modal if pre_bill is 1 */}
                {(branchInfo?.pre_bill === 1 || branchInfo?.pre_bill === "1" || branchInfo?.pre_bill === "Yes") && (
                  <button
                    onClick={() => {
                      const tbl = tableActionModal.table;
                      setTableActionModal({ show: false, table: null });
                      navigate("/checkout", {
                        state: {
                          table: {
                            table_id: tbl.table_id || tbl.id,
                            table_name: tbl.name
                          },
                          triggerPreBill: true
                        }
                      });
                    }}
                    className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-bold shadow-sm transition-colors"
                  >
                    📄 Pre-Bill Print
                  </button>
                )}

                {/* Hide Checkout for loginType "4", same as the top nav */}
                {loginType !== "4" && (
                  <button
                    onClick={() => {
                      const tbl = tableActionModal.table;
                      setTableActionModal({ show: false, table: null });
                      navigate("/checkout", {
                        state: {
                          table: {
                            table_id: tbl.table_id || tbl.id,
                            table_name: tbl.name
                          }
                        }
                      });
                    }}
                    className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-bold shadow-sm transition-colors"
                  >
                    💳 Proceed to Checkout
                  </button>
                )}
                <button
                  onClick={() => setTableActionModal({ show: false, table: null })}
                  className="w-full py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============ MOBILE SLIDE-UP KOT PANEL ============ */}
        {showKotDetails && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex flex-col justify-end z-50">
            <div
              className="bg-white text-gray-900 p-4 rounded-t-2xl max-h-[85vh] overflow-y-auto shadow-2xl border-t border-gray-200"
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
            >
              <div className="flex justify-between items-center mb-3 border-b border-gray-200 pb-2">
                <h2 className="text-base font-bold text-blue-900">
                  {selectedTable ? `KOT - ${selectedTable.name}` : "KOT"}
                </h2>
                <button
                  className="text-gray-500 hover:text-gray-900 font-bold"
                  onClick={() => setShowKotDetails(false)}
                >
                  ✕
                </button>
              </div>

              {selectedTable && previousOrders.length > 0 && (
                <div className="bg-amber-100 border-2 border-amber-400 p-3 rounded-xl mb-3 shadow-sm">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 mb-1.5">
                    🔥 Active KOTs for {selectedTable.name}
                  </h3>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {previousOrders.map((prev, pIdx) => (
                      <div key={pIdx} className="flex justify-between items-center text-xs text-amber-950 bg-white/90 p-2 rounded-lg border border-amber-200 font-semibold">
                        <span>{prev.item_name} {prev.remark_prod ? `(${prev.remark_prod})` : ""}</span>
                        <span className="bg-amber-600 text-white px-1.5 py-0.5 rounded text-[10px]">Qty: {prev.item_qty}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {kotItems.map((item) => (
                <div key={item.id} className="mb-2 bg-gray-50 p-3 rounded-lg border border-gray-200">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-gray-800">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <button
                        className="px-2 bg-red-600 text-white rounded text-xs font-bold"
                        onClick={() => handleDecrease(item)}
                      >
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        className="px-2 bg-green-600 text-white rounded text-xs font-bold"
                        onClick={() => handleIncrease(item)}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <input
                    list={`mobile-notes-${item.id}`}
                    type="text"
                    placeholder="Enter remark"
                    value={item.remark_prod || ""}
                    onFocus={() => fetchSpecialNotes(item.name)}
                    onChange={(e) =>
                      setKotItems(
                        kotItems.map((i) =>
                          i.id === item.id ? { ...i, remark_prod: e.target.value } : i
                        )
                      )
                    }
                    className="w-full mt-2 p-1.5 rounded bg-white border border-gray-300 text-gray-900 text-xs"
                  />
                  <datalist id={`mobile-notes-${item.id}`}>
                    {(specialNotes[item.name] || []).map((note) => (
                      <option key={note.id} value={note.note} />
                    ))}
                  </datalist>
                </div>
              ))}

              <hr className="my-3 border-gray-200" />
              <div className="flex justify-between font-bold mb-3 text-sm">
                <span>Total Items:</span>
                <span>{kotItems.reduce((acc, i) => acc + i.quantity, 0)}</span>
              </div>

              {branchInfo?.wifi_print === "1" && (
                <button
                  onClick={handleWifiPrint}
                  disabled={processing || kotItems.length === 0}
                  className={`w-full px-4 py-2 font-bold rounded-lg mb-2 text-sm text-white ${
                    processing ? "bg-gray-400 cursor-not-allowed" : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  🖨️ WiFi Print
                </button>
              )}

              {(branchInfo?.bluetooth_print === "1" || branchInfo?.bluetooth_print === 1) && (
                <button
                  onClick={handleBluetoothPrint}
                  disabled={processing || kotItems.length === 0}
                  className={`w-full px-4 py-2 font-bold rounded-lg mb-2 text-sm text-white ${
                    processing ? "bg-gray-400 cursor-not-allowed" : "bg-amber-600 hover:bg-amber-700"
                  }`}
                >
                  📶 Bluetooth Print
                </button>
              )}

              <button
                onClick={handleFinalizeKOT}
                disabled={processing || kotItems.length === 0}
                className={`w-full px-4 py-2 font-bold rounded-lg text-sm text-white ${
                  processing ? "bg-gray-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"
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
      </div>
    </Layout>
  );
}

export default Orders;