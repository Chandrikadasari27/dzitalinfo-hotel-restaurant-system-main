import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  API_BASE,
  UPLOADS_BASE,
  PRINT_DIRECTLY,
} from "../api/config";
import Layout from "../components/Layout";
import { FaSearch, FaEye, FaPrint, FaMoneyBillWave, FaBell } from "react-icons/fa";
import {
  MdTableBar,
  MdRestaurant,
  MdClose,
  MdAdd,
  MdArrowBack,
  MdSettings,
} from "react-icons/md";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getRenewalStatus } from "../utils/renewal";
import RenewalNotice from "../components/RenewalNotice";

// TODO: update this to match the actual route for your kitchen KOTs page (KotsByLogins.js)
const ONLINE_ORDERS_ROUTE = "/kots-by-kitchen";

// 🔊 Change this to use any sound. The file must be in the `public` folder.
const ALERT_SOUND_FILE = `${process.env.PUBLIC_URL}/alert.wav`;

// Only these service types count as "Online Orders" for the notification badge.
// Match is case-insensitive and trims whitespace, so "zomato", "Zomato ", etc. all match.

// const ONLINE_ORDER_SERVICE_TYPES = ["zomato", "swiggy", "take away"];
const ONLINE_ORDER_SERVICE_TYPES = ["zomato", "swiggy", "take away", "self order"];

const normSvc = (v) => String(v || "").replace(/\s+/g, "").toLowerCase();
const ONLINE_SET = ONLINE_ORDER_SERVICE_TYPES.map(normSvc);

function Orders() {
  const location = useLocation();
  const useNavigateInstance = useNavigate();
  const navigate = useNavigate();

  const {
    username,
    branch,
    clientCode,
    loginType,
  } = useAuth();

  /* ============================================================
     BASIC STATE
  ============================================================ */

  const [tables, setTables] = useState([]);
  const [serviceTypes, setServiceTypes] = useState([]);

  const [selectedService, setSelectedService] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [items, setItems] = useState([]);
  const [kotItems, setKotItems] = useState([]);
  const [previousOrders, setPreviousOrders] = useState([]);

  const [specialNotes, setSpecialNotes] = useState({});

  const [searchTerm, setSearchTerm] = useState("");
  const [shortcutTerm, setShortcutTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  const [branchInfo, setBranchInfo] = useState(null);
  const [companyDetails, setCompanyDetails] = useState(null);

  const [paymentModes, setPaymentModes] = useState([]);

  const [processing, setProcessing] = useState(false);
  const [loadingKot, setLoadingKot] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);

  const [tableSummary, setTableSummary] = useState({});

  const [showKotDetails, setShowKotDetails] = useState(false);

  /* 🔔 ONLINE ORDERS NOTIFICATION COUNT */
  const [onlineOrdersCount, setOnlineOrdersCount] = useState(0);

  const searchRef = useRef(null);
  const isSubmitting = useRef(false);

  /* ============================================================
     OCCUPIED TABLE ACTION MODAL
  ============================================================ */

  const [tableActionModal, setTableActionModal] = useState({
    show: false,
    table: null,
  });

  /* ============================================================
     SETTLEMENT MODAL
  ============================================================ */

  const [settlementModal, setSettlementModal] = useState({
    show: false,
    table: null,
  });

  const [settlementLoading, setSettlementLoading] = useState(false);

  const [chargeType, setChargeType] = useState("1"); // 1 = %, 0 = flat ₹
  const [chargePercent, setChargePercent] = useState(0);
  const [flatCharge, setFlatCharge] = useState(0);
  const [amountEdited, setAmountEdited] = useState(false);

const [settlement, setSettlement] = useState({
  cash: "",
  online: "",
  onlineMode: "",
  reference: "",
});

  /* ============================================================
     TRANSACTION NUMBER
  ============================================================ */

  const generateTransactionNumber = () => {
    const now = new Date();

    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");

    const hh = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");

    const ms = String(now.getMilliseconds()).padStart(3, "0");

    const rand = Math.floor(1000 + Math.random() * 9000);

    return `${yyyy}${mm}${dd}${hh}${min}${ss}${ms}${rand}`;
  };

  const printViaIframe = (htmlContent) => {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(htmlContent);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1000);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (e) {
      console.error("Iframe print error:", e);
    }
    cleanup();
  };
};

  /* ============================================================
     IMAGE PATHS
  ============================================================ */

  const GROUP_IMAGE_BASE = `${UPLOADS_BASE.replace("/api", "")}/groups`;
  const ITEM_IMAGE_BASE = `${UPLOADS_BASE.replace("/api", "")}/items`;

  /* ============================================================
     CURRENT TIME
  ============================================================ */

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  /* ============================================================
     FETCH BRANCH INFORMATION
  ============================================================ */

  useEffect(() => {
    if (!branch) return;

    const fetchBranchInfo = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`
        );

        const data = await res.json();

        if (Array.isArray(data) && data.length > 0) {
          setBranchInfo(data[0]);

          if (data[0].service_type_show === "0") {
            setSelectedService({
              id: "normal",
              name: "Normal",
            });
          }
        }
      } catch (error) {
        console.error("Error fetching branch info:", error);
      }
    };

    fetchBranchInfo();
  }, [branch]);

  /* ============================================================
     FETCH COMPANY
  ============================================================ */

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company`
        );

        const data = await res.json();

        if (data?.status === "ok" && data.data?.length > 0) {
          setCompanyDetails(data.data[0]);
        }
      } catch (error) {
        console.error("Error fetching company:", error);
      }
    };

    fetchCompany();
  }, []);

    /* ===== RENEWAL STATUS ===== */
  const renewalInfo = useMemo(
    () => getRenewalStatus(companyDetails),
    [companyDetails]
  );
  const [showGraceNotice, setShowGraceNotice] = useState(false);

  useEffect(() => {
    if (renewalInfo.state === "grace") setShowGraceNotice(true);
  }, [renewalInfo.state]);

    // Blocked (after 7 days grace): never allow the Orders page
  useEffect(() => {
    if (renewalInfo.state === "blocked") {
      navigate("/dashboard", { replace: true, state: { renewalBlocked: true } });
    }
  }, [renewalInfo.state, navigate]);

  /* ============================================================
     FETCH PAYMENT MODES
  ============================================================ */

  useEffect(() => {
    const fetchPaymentModes = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payment_modes&condition=status`
        );

       const data = await res.json();

        if (Array.isArray(data)) {
          setPaymentModes(data);
        }
      } catch (error) {
        console.error("Error fetching payment modes:", error);
      }
    };

    fetchPaymentModes();
  }, []);

  /* ============================================================
     FETCH SERVICE TYPES (DEFAULT TO DINE IN)
  ============================================================ */

  useEffect(() => {
    if (!clientCode || !branchInfo) return;

    const fetchServiceTypes = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=service_types&client_code=${encodeURIComponent(
            clientCode
          )}`
        );

        const data = await res.json();

        const result = Array.isArray(data) ? data : [];

        setServiceTypes(result);

        if (branchInfo.service_type_show === "0") {
          setSelectedService({
            id: "normal",
            name: "Normal",
          });
        } else if (result.length > 0 && !selectedService) {
          const defaultService =
            result.find(
              (s) =>
                String(s.name || "").trim().toLowerCase() === "dine in"
            ) || result[0];
          setSelectedService(defaultService);
        }

        const autoTable = location.state?.autoSelectTable || "";

        if (!autoTable && location.pathname === "/orders") {
          setSelectedTable(null);
        }
      } catch (error) {
        console.error(
          "Error fetching service types:",
          error
        );
      }
    };

    fetchServiceTypes();
  }, [clientCode, branchInfo, location.state, location.pathname]);

  /* ============================================================
     FETCH CATEGORIES
  ============================================================ */

  useEffect(() => {
    if (!branch) return;

    const fetchCategories = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=groups&transac=get&condition=get_active_groups&branch=${branch}`
        );

        const data = await res.json();

        setCategories(
          Array.isArray(data) ? data : []
        );
      } catch (error) {
        console.error(
          "Error fetching categories:",
          error
        );
      }
    };

    fetchCategories();
  }, [branch]);

  /* ============================================================
     FETCH ITEMS (PASSING SELECTED SERVICE TYPE NAME DYNAMICALLY)
  ============================================================ */

  useEffect(() => {
    if (!branch || !branchInfo) return;

    const fetchItems = async () => {
      try {
        setProcessing(true);

        const url =
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
          `&table=items` +
          `&transac=get` +
          `&condition=get_active_items_by_service_type_name` +
          `&branch=${branch}` +
          `&service_type_name=${encodeURIComponent(
            selectedService?.name || ""
          )}`;

        const res = await fetch(url);
        const data = await res.json();

        setItems(
          Array.isArray(data) ? data : []
        );
      } catch (error) {
        console.error(
          "Error fetching items:",
          error
        );

        setItems([]);
      } finally {
        setProcessing(false);
      }
    };

    fetchItems();
  }, [branch, branchInfo, selectedService]);

  /* ============================================================
     FETCH TABLES
  ============================================================ */

  const fetchTables = async (silent = false) => {
    if (!branch) return;

    try {
      if (!silent) setLoadingTables(true);

      const url =
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123` +
        `&table=get_active_table` +
        `&transac=get` +
        `&condition=get_status_active_tables` +
        `&branch=${branch}`;

      const response = await fetch(url);
      const data = await response.json();

      if (!Array.isArray(data)) {
        setTables([]);
        setTableSummary({});
        return;
      }

      const mappedTables = data.map((t, idx) => ({
        id:
          t.table_id ??
          t.id ??
          idx + 1,

        table_id:
          t.table_id ??
          t.id ??
          idx + 1,

        name:
          t.table_name ??
          t.name ??
          `Table ${idx + 1}`,

        table_name:
          t.table_name ??
          t.name ??
          `Table ${idx + 1}`,

        seats:
          t.seats ??
          t.capacity ??
          4,

        status:
          String(
            t.table_booked_status ??
              t.status ??
              "0"
          ) === "1" ||
          String(
            t.status || ""
          ).toLowerCase() === "occupied"
            ? "Occupied"
            : "Available",

        service_type_name:
          t.service_type_name ||
          "Dine In",
        
        additional_charge_per:
          t.additional_charge_per ||
          0,

        raw: t,
      }));

      setTables(mappedTables);

      const occupiedTables =
        mappedTables.filter(
          (t) => t.status === "Occupied"
        );

      const summaries = {};

      await Promise.all(
        occupiedTables.map(async (tbl) => {
          try {
            const kotRes = await fetch(
              `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
                tbl.name
              )}&condition=branch&branch=${branch}`
            );

            const kotData =
              await kotRes.json();

            if (
              kotData?.status === "success" &&
              Array.isArray(kotData.data) &&
              kotData.data.length > 0
            ) {
              const list =
                kotData.data;

              const firstTime =
                list[0].kot_time ||
                list[0].created_at ||
                list[0].date ||
                null;

              const totalVal =
                list.reduce(
                  (sum, item) => {
                    const price = Number(
                      item.item_taxable_price ??
                        item.item_price ??
                        item.price ??
                        item.rate ??
                        0
                    );

                    const qty = Number(
                      item.item_qty ??
                        item.quantity ??
                        0
                    );

                    return (
                      sum +
                      price * qty
                    );
                  },
                  0
                );

              summaries[tbl.name] = {
                firstTime,
                totalVal,
                itemCount: list.reduce(
                  (sum, item) =>
                    sum +
                    Number(
                      item.item_qty ??
                        item.quantity ??
                        0
                    ),
                  0
                ),
              };
            }
          } catch (error) {
            console.error(
              `Error fetching summary for ${tbl.name}:`,
              error
            );
          }
        })
      );

      setTableSummary(summaries);
    } catch (error) {
      console.error(
        "Error fetching tables:",
        error
      );

      setTables([]);
      setTableSummary({});
    } finally {
      setLoadingTables(false);
    }
  };

  useEffect(() => {
    if (branchInfo) {
      fetchTables();
    }
  }, [branchInfo, branch]);


  // auto-refresh tables (paste here)
useEffect(() => {
  if (!branchInfo || selectedTable) return;

  const refresh = () => {
    if (document.visibilityState === "visible") fetchTables(true);
  };

  const interval = setInterval(refresh, 5000);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);

  return () => {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("focus", refresh);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [branchInfo, branch, selectedTable]);

  /* ============================================================
     LIVE KOT ITEM STATUS BY TABLE (for status badges on cards)
     Same status map / endpoint as the KotsByLogins (Kitchen) page.
  ============================================================ */

  const [kotStatusByTable, setKotStatusByTable] = useState({});

  const baseStatusMap = {
    1: "Order Placed",
    2: "Order Accepted",
    3: "Food Ready",
    4: "Served",
    5: "Waiting for Admin Approval",
    6: "Cancelled",
  };

  const statusColors = {
    "Order Placed": "#ca8a04",
    "Order Accepted": "#16a34a",
    "Food Ready": "#2563eb",
    "Food Preparing": "#16a34a",
    "Collect Food": "#2563eb",
    Served: "#16a34a",
    Cancelled: "#dc2626",
    "Waiting for Admin Approval": "#d97706",
  };

  const shortStatusLabel = {
    "Order Placed": "Placed",
    "Order Accepted": "Accepted",
    "Food Ready": "Ready",
    "Food Preparing": "Preparing",
    "Collect Food": "Collect",
    Served: "Served",
    "Waiting for Admin Approval": "Pending Appr.",
  };

  useEffect(() => {
    if (!branch) return;

    const fetchKotStatuses = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_today_kots&condition=branch&branch=${branch}&login_type=${loginType}&login_name=${username}`
        );

        const data = await res.json();

        if (!Array.isArray(data)) return;

        const grouped = {};

        data.forEach((item) => {
          const rawStatus = Number(item.kot_running_status);

          if (rawStatus === 6) return; // skip cancelled items in the badge summary

          let displayStatus = baseStatusMap[rawStatus] || "Unknown";

          if (rawStatus === 2) {
            displayStatus =
              Number(loginType) === 4 ? "Food Preparing" : "Order Accepted";
          } else if (rawStatus === 3) {
            displayStatus =
              Number(loginType) === 4 ? "Collect Food" : "Food Ready";
          }

          const tableName = item.table_name || "—";

          if (!grouped[tableName]) {
            grouped[tableName] = { statusCounts: {} };
          }

          grouped[tableName].statusCounts[displayStatus] =
            (grouped[tableName].statusCounts[displayStatus] || 0) + 1;
        });

        setKotStatusByTable(grouped);
      } catch (error) {
        console.error("Error fetching KOT statuses:", error);
      }
    };

    fetchKotStatuses();

    const interval = setInterval(fetchKotStatuses, 5000);

    return () => clearInterval(interval);
  }, [branch, loginType, username]);

  /* ============================================================
     FETCH ONLINE ORDERS COUNT (for notification badge)
  ============================================================ */

  useEffect(() => {
    if (!branch) return;

    const fetchOnlineOrdersCount = async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_today_kots&condition=branch&branch=${branch}&login_type=${loginType}&login_name=${username}`
        );

        const data = await res.json();

        if (Array.isArray(data)) {
         const pendingCount = data.filter((item) => {
          const isPlaced = Number(item.kot_running_status) === 1;

          const isOnlineChannel =
            ONLINE_SET.includes(normSvc(item.service_type_name)) ||
            String(item.mobile || "").trim() !== "" ||
            String(item.source || "").toLowerCase() === "self_order" ||
            String(item.self_order ?? "") === "1" ||
            String(item.is_self_order ?? "") === "1";

          return isPlaced && isOnlineChannel;
        }).length;

          setOnlineOrdersCount(pendingCount);
        }
      } catch (error) {
        console.error("Error fetching online orders count:", error);
      }
    };

    fetchOnlineOrdersCount();

    const interval = setInterval(fetchOnlineOrdersCount, 5000);

    return () => clearInterval(interval);
  }, [branch, loginType, username]);


  /* ============================================================
   🔊 ALERT SOUND (plays your own sound file from /public)
============================================================ */

const alertAudioRef = useRef(null);
const [audioUnlocked, setAudioUnlocked] = useState(false);

// create the audio once
useEffect(() => {
  const audio = new Audio(ALERT_SOUND_FILE);
  audio.loop = true;
  alertAudioRef.current = audio;

  return () => {
    audio.pause();
    alertAudioRef.current = null;
  };
}, []);

// unlock sound on the first real click or key press (browser rule)
useEffect(() => {
  const unlock = () => setAudioUnlocked(true);

  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });

  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}, []);

// sound is OFF unless the branch has it switched ON
const soundEnabled = String(branchInfo?.sound_alert ?? "0") === "1";

// play while online orders are pending and sound is ON, otherwise stop
useEffect(() => {
  const audio = alertAudioRef.current;
  if (!audio || !audioUnlocked) return;

  if (onlineOrdersCount > 0 && soundEnabled) {
    audio.play().catch((e) => console.error("Alert sound error:", e));
  } else {
    audio.pause();
    audio.currentTime = 0;
  }
}, [onlineOrdersCount, audioUnlocked, soundEnabled]);

  /* ============================================================
     FETCH PREVIOUS KOT
  ============================================================ */

  const fetchKotDetails = async (tableName) => {
    if (!tableName) {
      setPreviousOrders([]);
      return [];
    }

    setLoadingKot(true);

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
          tableName
        )}&condition=branch&branch=${branch}`
      );

      const data = await res.json();

      const result =
        data?.status === "success" &&
        Array.isArray(data.data)
          ? data.data
          : [];

      setPreviousOrders(result);

      return result;
    } catch (error) {
      console.error(
        "Error fetching KOT details:",
        error
      );

      setPreviousOrders([]);

      return [];
    } finally {
      setLoadingKot(false);
    }
  };

  useEffect(() => {
    if (!selectedTable) {
      setPreviousOrders([]);
      return;
    }

    fetchKotDetails(
      selectedTable.name
    );
  }, [selectedTable, branch]);

  /* ============================================================
     AUTO SELECT TABLE FROM NAVBAR / LOCATION STATE CHANGES
  ============================================================ */
// clear selection only when navigation state changes
useEffect(() => {
  if (!location.state?.autoSelectTable) {
    setSelectedTable(null);
  }
}, [location.state]);

// auto-select a table when tables load
useEffect(() => {
  if (!location.state?.autoSelectTable) return;
  if (!tables.length) return;

  const target = String(location.state.autoSelectTable).trim().toLowerCase();
  const table = tables.find(
    (t) => String(t.name).trim().toLowerCase() === target
  );

  if (table) {
    if (target === "take away") {
      openTableForOrder(table);
    } else if (table.status === "Occupied") {
      setTableActionModal({ show: true, table });
    } else {
      openTableForOrder(table);
    }
  }
}, [tables, location.state]);

  /* ============================================================
     TABLE / SERVICE HANDLERS
  ============================================================ */
  const isTakeAwayOrder = () =>
  normSvc(selectedService?.name || selectedTable?.service_type_name) === "takeaway";

  const resetOrderState = () => {
    setSelectedTable(null);
    setSelectedCategory(null);
    setKotItems([]);
    setSearchTerm("");
    setShortcutTerm("");
    setSelectedItem(null);
    setPreviousOrders([]);
    setShowKotDetails(false);
    setHasBrowsedItems(false);

    if (serviceTypes.length > 0 && branchInfo?.service_type_show === "1") {
      const defaultService =
        serviceTypes.find(
          (s) =>
            String(s.name || "").trim().toLowerCase() === "dine in"
        ) || serviceTypes[0];
      setSelectedService(defaultService);
    }
  };

  const handleBackToService = () => {
    if (kotItems.length > 0) {
      const confirmChange = window.confirm(
        "Changing service type will clear the current unsaved order. Continue?"
      );

      if (!confirmChange) {
        return;
      }
    }

    resetOrderState();
  };

  const openTableForOrder = async (table) => {
    setSelectedTable(table);
    setSelectedCategory(null);
    setKotItems([]);
    setSearchTerm("");
    setShortcutTerm("");
    setSelectedItem(null);
    setHasBrowsedItems(false);

    const matchedService = serviceTypes.find(
      (s) =>
        String(s.name || "").trim().toLowerCase() ===
        String(table.service_type_name || "").trim().toLowerCase()
    );
    if (matchedService) {
      setSelectedService(matchedService);
    }

    await fetchKotDetails(table.name);
  };

  const handleTableClick = (table) => {
    if (table.status === "Occupied") {
      setTableActionModal({
        show: true,
        table,
      });

      return;
    }

    openTableForOrder(table);
  };

  const handleSelectService = (service) => {
    setSelectedService(service);
  };

  /* ============================================================
     CATEGORY / ITEM
  ============================================================ */

  const [hasBrowsedItems, setHasBrowsedItems] = useState(false);

  const handleSelectCategory = (
    category
  ) => {
    setSelectedCategory(category);
    setSearchTerm("");
    setShortcutTerm("");
    setSelectedItem(null);
    setHasBrowsedItems(true);
  };

  const handleAddItem = (item) => {
    setSelectedItem(item.id);

    const existing =
      kotItems.find(
        (i) => String(i.id) === String(item.id)
      );

    if (existing) {
      setKotItems((prev) =>
        prev.map((i) =>
          String(i.id) === String(item.id)
            ? {
                ...i,
                quantity:
                  Number(i.quantity || 0) + 1,
              }
            : i
        )
      );
    } else {
      setKotItems((prev) => [
        ...prev,
        {
          ...item,

          quantity: 1,

          name:
            item.item_name,

          price:
            item.item_price,

          group_name:
            item.group,

          remark_prod: "",

          service_type_name:
            selectedService?.name ||
            item.service_type_name ||
            "",
        },
      ]);
    }

    setSearchTerm("");

    if (searchRef.current) {
      searchRef.current.focus();
    }
  };

  const handleIncrease = (
    item
  ) => {
    setKotItems((prev) =>
      prev.map((i) =>
        String(i.id) === String(item.id)
          ? {
              ...i,
              quantity:
                Number(i.quantity || 0) +
                1,
            }
          : i
      )
    );
  };

  const handleDecrease = (
    item
  ) => {
    setKotItems((prev) =>
      prev
        .map((i) =>
          String(i.id) === String(item.id)
            ? {
                ...i,
                quantity:
                  Number(i.quantity || 0) -
                  1,
              }
            : i
        )
        .filter(
          (i) =>
            Number(i.quantity || 0) >
            0
        )
    );
  };

  const fetchSpecialNotes = async (
    itemName
  ) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=special_notes&branch=${branch}&item_name=${encodeURIComponent(
          itemName
        )}`
      );

      const data = await res.json();

      setSpecialNotes((prev) => ({
        ...prev,

        [itemName]:
          Array.isArray(data)
            ? data
            : [],
      }));
    } catch (error) {
      console.error(
        "Error fetching special notes:",
        error
      );
    }
  };

  /* ============================================================
     FILTERED ITEMS
  ============================================================ */

  const filteredItems = useMemo(() => {
    const search = String(searchTerm || "").toLowerCase();
    const shortcutSearch = String(shortcutTerm || "").toLowerCase();

    if (!hasBrowsedItems && !search && !shortcutSearch) {
      return [];
    }

    return items.filter((item) => {
      const matchesCategory =
        selectedCategory
          ? item.group ===
            selectedCategory.item_name
          : true;

      const itemName =
        String(
          item.item_name || ""
        ).toLowerCase();

      const shortcut =
        String(
          item.short_cut || ""
        ).toLowerCase();

      const matchesName =
        search
          ? itemName.includes(search)
          : false;

      const matchesShortcut =
        shortcutSearch
          ? shortcut.includes(
              shortcutSearch
            )
          : false;

      if (
        !search &&
        !shortcutSearch
      ) {
        return matchesCategory;
      }

      return (
        matchesCategory &&
        (matchesName ||
          matchesShortcut)
      );
    });
  }, [
    items,
    selectedCategory,
    searchTerm,
    shortcutTerm,
    hasBrowsedItems,
  ]);

  /* ============================================================
     GET LATEST ITEM RATE BASED ON TABLE'S SERVICE TYPE
  ============================================================ */

  const getItemRate = (kotItem, targetServiceType = null) => {
    const itemName = String(kotItem.item_name || kotItem.name || "").trim().toLowerCase();
    const serviceName = String(targetServiceType || selectedService?.name || kotItem.service_type_name || "").trim().toLowerCase();

    const matchedItem = items.find(
      (i) => 
        String(i.item_name || "").trim().toLowerCase() === itemName &&
        (!serviceName || String(i.service_type_name || "").trim().toLowerCase() === serviceName)
    ) || items.find(
      (i) => String(i.item_name || "").trim().toLowerCase() === itemName
    );

    const basePrice = Number(
      matchedItem?.item_price ??
      matchedItem?.price ??
      matchedItem?.rate ??
      kotItem.item_taxable_price ??
      kotItem.item_price ??
      kotItem.price ??
      kotItem.rate ??
      kotItem.item_rate ??
      kotItem.selling_price ??
      0
    );

    return basePrice;
  };

  /* ============================================================
     KOT PAYLOAD
  ============================================================ */

  const getKotPayload = () => {
    return kotItems.map((item) => ({
      table_name:
        selectedTable?.name || "",

      item_name:
        item.name ||
        item.item_name ||
        "",

      item_qty:
        Number(
          item.quantity ??
            item.item_qty ??
            0
        ),

      group_name:
        item.group_name ||
        item.group ||
        "",

      item_price:
        Number(getItemRate(item)),

      remark_prod:
        item.remark_prod || "",

      branch,

      service_type_name:
        selectedService?.name ||
        item.service_type_name ||
        selectedTable?.service_type_name ||
        "Dine In",
    }));
  };

  /* ============================================================
     SAVE KOT
  ============================================================ */

  const saveKot = async () => {
    if (
      isSubmitting.current ||
      processing
    ) {
      return null;
    }

    if (
      !selectedTable ||
      kotItems.length === 0
    ) {
      alert(
        "Select a table and add items first!"
      );

      return null;
    }

    const orderRef =
      generateTransactionNumber();

    isSubmitting.current = true;
    setProcessing(true);

    try {
      const payload =
        getKotPayload();

      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_kot&username=${username}&branch=${branch}&order_ref=${orderRef}`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body:
            JSON.stringify(payload),
        }
      );

      const result =
        await res.json();

      if (
        !result ||
        result.status !==
          "success"
      ) {
        alert(
          "Server error: Failed to save KOT."
        );

        return null;
      }

            // Grace period: remind on every order
      if (renewalInfo.state === "grace") {
        setShowGraceNotice(true);
      }

      return orderRef;
    } catch (error) {
      console.error(
        "Save KOT error:",
        error
      );

      alert(
        "Network error! Could not save KOT."
      );

      return null;
    } finally {
      setProcessing(false);
      isSubmitting.current = false;
    }
  };

  /* ============================================================
     GET DAY SERIAL NUMBER
  ============================================================ */

  const getDaySerialNumber = async (
    orderRef
  ) => {
    try {
      const srRes = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=get_kot_by_order_ref&order_ref=${orderRef}`
      );

      const srData =
        await srRes.json();

      return (
        srData?.[0]?.day_srno ||
        "—"
      );
    } catch (error) {
      console.error(
        "Error fetching KOT serial:",
        error
      );

      return "—";
    }
  };

  /* ============================================================
     PRINT KOT - NORMAL
  ============================================================ */

  const printKotWindow = async (
    orderRef
  ) => {
    const daySrNo =
      await getDaySerialNumber(
        orderRef
      );

    const now = new Date();

    const dd =
      String(
        now.getDate()
      ).padStart(2, "0");

    const mm =
      String(
        now.getMonth() + 1
      ).padStart(2, "0");

    const yyyy =
      now.getFullYear();

    const timeStr =
      now.toLocaleTimeString(
        [],
        {
          hour: "2-digit",
          minute: "2-digit",
        }
      );

    const dateTimeStr =
      `${dd}/${mm}/${yyyy} ${timeStr}`;

    const escapeHtml = (
      value
    ) =>
      String(
        value ?? ""
      )
        .replace(
          /&/g,
          "&amp;"
        )
        .replace(
          /</g,
          "&lt;"
        )
        .replace(
          />/g,
          "&gt;"
        )
        .replace(
          /"/g,
          "&quot;"
        )
        .replace(
          /'/g,
          "&#039;"
        );

    const printContent = `
      <html>
        <head>
          <title>KOT - ${escapeHtml(
            selectedTable?.name
          )}</title>

          <style>
            body {
              font-family: monospace;
              padding: 10px;
              width: 300px;
              color: #000;
              font-size: 20px;
            }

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

            h2 {
              text-align: center;
              margin-bottom: 5px;
              font-size: 28px;
            }

            h3 {
              text-align: center;
              margin-bottom: 10px;
              font-size: 18px;
            }

            ul {
              list-style: none;
              padding: 0;
            }

            li {
              margin-bottom: 6px;
              font-size: 26px;
              font-weight: bold;
            }

            .datetime {
              text-align: center;
              font-size: 16px;
              margin-bottom: 8px;
            }
          </style>
        </head>

        <body>

          <div class="circle">
            ${escapeHtml(daySrNo)}
          </div>

          <h2>
            KOT - ${escapeHtml(
              selectedTable?.name
            )} (${escapeHtml(selectedService?.name || selectedTable?.service_type_name || "")})
          </h2>

          ${
            selectedTable?.raw?.room_no
              ? `<h3>ROOM ${escapeHtml(selectedTable.raw.room_no)}</h3>`
              : ""
          }

          <div class="datetime">
            ${escapeHtml(
              dateTimeStr
            )}
          </div>

          <ul>
            ${kotItems
              .map(
                (i) => `
                  <li>
                    ${Number(
                      i.quantity || 1
                    )} x
                    ${escapeHtml(
                      i.name
                    )}

                    ${
                      i.remark_prod
                        ? `<br><small>
                            Remark:
                            ${escapeHtml(
                              i.remark_prod
                            )}
                          </small>`
                        : ""
                    }
                  </li>
                `
              )
              .join("")}
          </ul>

          <p style="text-align:center;">
            Thank you! Serve promptly.
          </p>

        </body>
      </html>
    `;

    printViaIframe(printContent);
  };


  

  /* ============================================================
     NORMAL FINALIZE KOT (AUTO-CHECKOUT FOR TAKE AWAY)
  ============================================================ */

  const handleFinalizeKOT =
    async () => {
      if (
        isSubmitting.current ||
        processing
      ) {
        return;
      }

      if (
        !selectedTable ||
        kotItems.length === 0
      ) {
        alert(
          "Select table and add items first!"
        );

        return;
      }

      const orderRef =
        await saveKot();

      if (!orderRef) {
        return;
      }

      await printKotWindow(
        orderRef
      );

      const isTakeAway =
      String(selectedTable?.name || "").replace(/\s+/g, "").toLowerCase() === "takeaway" ||
      String(selectedService?.name || "").replace(/\s+/g, "").toLowerCase() === "takeaway";

      if (isTakeAwayOrder()) {
        // Automatically direct Take Away to checkout/settlement right after finalizing KOT
         goToCheckout(selectedTable, false, true);
      } else {
        resetOrderState();
        await fetchTables();
      }
    };


    


  /* ============================================================
     WIFI PRINT
  ============================================================ */

  const handleWifiPrint =
    async () => {
      if (
        isSubmitting.current ||
        processing
      ) {
        return;
      }

      if (
        !selectedTable ||
        kotItems.length === 0
      ) {
        alert(
          "Select table and add items first!"
        );

        return;
      }

      const orderRef =
        await saveKot();

      if (!orderRef) {
        return;
      }

      const activeClientCode =
        clientCode ||
        localStorage.getItem(
          "clientCode"
        );

      try {
        const printUrl =
          `${PRINT_DIRECTLY}?order_ref=${encodeURIComponent(
            orderRef
          )}&client_code=${encodeURIComponent(
            activeClientCode || ""
          )}&printer_ip=${encodeURIComponent(
            branchInfo?.printer_ip || ""
          )}`;

        const printWindow =
          window.open(
            printUrl,
            "_blank"
          );

        setTimeout(() => {
          try {
            printWindow?.close();
          } catch {}
        }, 2000);

        const isTakeAway =
          String(selectedTable?.name || "").replace(/\s+/g, "").toLowerCase() === "takeaway" ||
          String(selectedService?.name || "").replace(/\s+/g, "").toLowerCase() === "takeaway";

        if (isTakeAway) {
           goToCheckout(selectedTable, false, true);
        } else {
          resetOrderState();
          await fetchTables();
        }
      } catch (error) {
        console.error(
          "WiFi print error:",
          error
        );

        alert(
          "Could not execute WiFi print."
        );
      }
    };

  /* ============================================================
     BLUETOOTH PRINT
  ============================================================ */

  const handleBluetoothPrint =
    async () => {
      if (
        isSubmitting.current ||
        processing
      ) {
        return;
      }

      if (
        !selectedTable ||
        kotItems.length === 0
      ) {
        alert(
          "Select table and add items first!"
        );

        return;
      }

      const orderRef =
        await saveKot();

      if (!orderRef) {
        return;
      }

      try {
        const daySrNo =
          await getDaySerialNumber(
            orderRef
          );

        const lineSeparator =
          "--------------------------------\n";

        let printText =
          `        ${
            branchInfo?.name ||
            "RESTAURANT"
          }        \n`;

        if (branchInfo?.address) {
          printText +=
            `     ${branchInfo.address}\n`;
        }

        printText +=
          lineSeparator;

        printText +=
          `TOKEN: [ ${daySrNo} ]\n`;

        printText +=
          `TABLE: ${selectedTable.name} (${selectedService?.name || selectedTable?.service_type_name || ""})\n`;

        if (selectedTable?.raw?.room_no) {
          printText +=
            `ROOM:  ${selectedTable.raw.room_no}\n`;
        }

        printText +=
          `DATE:  ${new Date().toLocaleString()}\n`;

        printText +=
          lineSeparator;

        printText +=
          `QTY   ITEM NAME          REMARK\n`;

        printText +=
          lineSeparator;

        kotItems.forEach(
          (i) => {
            const qtyStr =
              String(
                i.quantity || 1
              ).padEnd(
                5,
                " "
              );

            const nameStr =
              String(
                i.name || ""
              ).padEnd(
                18,
                " "
              );

            const remarkStr =
              i.remark_prod
                ? `(${i.remark_prod})`
                : "";

            printText +=
              `${qtyStr} ${nameStr} ${remarkStr}\n`;
          }
        );

        printText +=
          lineSeparator;

        printText +=
          "    Thank you! Serve promptly.    \n\n\n";

        const rawBtUrl =
          `rawbt:?text=${encodeURIComponent(
            printText
          )}`;

        window.location.href =
          rawBtUrl;

        const isTakeAway =
        String(selectedTable?.name || "").replace(/\s+/g, "").toLowerCase() === "takeaway" ||
        String(selectedService?.name || "").replace(/\s+/g, "").toLowerCase() === "takeaway";

        setTimeout(
          async () => {
            if (isTakeAway) {
                goToCheckout(selectedTable, false, true);
            } else {
              resetOrderState();
              await fetchTables();
            }
          },
          1500
        );
      } catch (error) {
        console.error(
          "Bluetooth print error:",
          error
        );

        alert(
          "Network error! Could not execute Bluetooth print."
        );
      }
    };

  /* ============================================================
     PRE-BILL / CHECKOUT
  ============================================================ */

   const goToCheckout = (table, preBill = false, autoPrintBill = false) => {
    setTableActionModal({ show: false, table: null });
    setPrintActionModal({ show: false, table: null });

    navigate("/checkout", {
      state: {
        table: {
          table_id: table.table_id || table.id,
          table_name: table.table_name || table.name,
          service_type_name: table.service_type_name || selectedService?.name || "",
        },
        triggerPreBill: preBill,
        autoPrintBill,
      },
    });
  };

  /* ============================================================
     SETTLEMENT - FETCH ACTIVE KOT
  ============================================================ */


  const loadSettlementCharge = async (table) => {
  setChargeType("1");
  setChargePercent(0);
  setFlatCharge(0);

  try {
    const res = await fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&branch=${branch}&table=tables`
    );
    const data = await res.json();
    if (!Array.isArray(data)) return;

    const tid = table.table_id || table.id;
    const svc = String(table.service_type_name || "").trim().toLowerCase();
    const tname = String(table.table_name || table.name || "").trim().toLowerCase();

    const sel =
      data.find((t) => tid && String(t.table_id || t.id) === String(tid)) ||
      data.find(
        (t) =>
          String(t.table_name || t.name || "").trim().toLowerCase() === tname &&
          (!svc || String(t.service_type_name || "").trim().toLowerCase() === svc)
      );

    if (!sel) return;

    const ct = String(sel.charge_type ?? "1");
    setChargeType(ct);
    if (ct === "0") {
      setFlatCharge(Number(sel.additional_charge_amount || 0));
    } else {
      setChargePercent(Number(sel.additional_charge_per || 0));
    }
  } catch (e) {
    console.error("Charge load error:", e);
  }
};


  const openSettlement =
    async (table) => {
      setTableActionModal({
        show: false,
        table: null,
      });

      setPrintActionModal({
        show: false,
        table: null,
      });

      setSettlementModal({
        show: true,
        table,
      });

      setAmountEdited(false);
      loadSettlementCharge(table);

      setSettlement({
        cash: "",
        online: "",
        onlineMode:
          paymentModes.find(
            (m) => String(m.name || "").trim().toLowerCase() !== "cash"
          )?.name || "",
        reference: "",
      });

      setSettlementLoading(true);

      try {
        const result =
          await fetchKotDetails(
            table.name
          );

       
      } catch (error) {
        console.error(
          "Settlement load error:",
          error
        );
      } finally {
        setSettlementLoading(
          false
        );
      }
    };

  /* ============================================================
     SETTLEMENT TOTALS
  ============================================================ */

  const settlementItems =
    settlementModal.table
      ? previousOrders
      : [];

  const settlementSubtotal =
    settlementItems.reduce(
      (sum, item) => {
        const targetSvc = settlementModal.table?.service_type_name || selectedService?.name;
        const price = getItemRate(item, targetSvc);

        const qty =
          Number(
            item.item_qty ??
              item.quantity ??
              0
          );

        return (
          sum +
          price * qty
        );
      },
      0
    );

 const billWithKotEnabled =
  branchInfo?.bill_with_kot === undefined ||
  branchInfo?.bill_with_kot === null ||
  String(branchInfo?.bill_with_kot) === "1";

const settlementChargeAmount = !billWithKotEnabled
  ? 0
  : String(chargeType) === "0"
    ? Number(flatCharge || 0)
    : (settlementSubtotal * Number(chargePercent || 0)) / 100;

const settlementGrandTotal = Math.round(
  settlementSubtotal + settlementChargeAmount
);

const onlineModes = paymentModes.filter(
  (m) => String(m.name || "").trim().toLowerCase() !== "cash"
);

const cashIn = Number(settlement.cash || 0);
const onlineIn = Number(settlement.online || 0);
const totalReceived = cashIn + onlineIn;
const returnAmount = Math.max(0, totalReceived - settlementGrandTotal);
const balanceDue = Math.max(0, settlementGrandTotal - totalReceived);
const netCash = cashIn - returnAmount; // cash actually kept

const effectivePct =
  settlementSubtotal > 0
    ? (settlementChargeAmount / settlementSubtotal) * 100
    : 0;

const chargePctDisplay =
  String(chargeType) === "1"
    ? chargePercent || ""
    : effectivePct
      ? Number(effectivePct.toFixed(2))
      : "";

const chargeAmtDisplay =
  String(chargeType) === "0"
    ? flatCharge || ""
    : settlementChargeAmount
      ? Number(settlementChargeAmount.toFixed(2))
      : "";

const onChargePercentChange = (v) => {
  setChargeType("1");
  setFlatCharge(0);
  setChargePercent(v);
};

const onChargeAmountChange = (v) => {
  setChargeType("0");
  setChargePercent(0);
  setFlatCharge(v);
};

// keep "Amount Received" in sync with the total until the cashier edits it
// Cash auto = Total - Online, until cashier edits cash manually
useEffect(() => {
  if (!settlementModal.show || settlementLoading || amountEdited) return;
  const rem = Math.max(0, settlementGrandTotal - Number(settlement.online || 0));
  setSettlement((prev) => ({
    ...prev,
    cash: rem > 0 ? rem.toFixed(2) : "",
  }));
}, [settlementModal.show, settlementLoading, amountEdited, settlementGrandTotal, settlement.online]);

  /* ============================================================
     SUBMIT BILLING
  ============================================================ */

  const submitSettlementBilling =
    async () => {
      if (
        settlementLoading ||
        processing
      ) {
        return false;
      }

      const table =
        settlementModal.table;

      if (!table) {
        alert(
          "Settlement table not selected."
        );

        return false;
      }

      if (
        !settlementItems.length
      ) {
        alert(
          "No active KOT items found for this table."
        );

        return false;
      }

if (totalReceived <= 0) {
  alert("Please enter a valid payment amount.");
  return false;
}

if (returnAmount > cashIn) {
  alert("Return amount cash nunchi ivvali. Online amount ekkuva undi, cash taggindi.");
  return false;
}

if (totalReceived < settlementGrandTotal) {
  const proceed = window.confirm(
    `Received ₹${totalReceived.toFixed(2)} is less than bill ₹${settlementGrandTotal.toFixed(2)}. Continue?`
  );
  if (!proceed) return false;
}

const paymentMode =
  onlineIn > 0
    ? settlement.onlineMode || onlineModes[0]?.name || "Online"
    : "Cash";

      const isCash =
        String(
          paymentMode
        )
          .trim()
          .toLowerCase() ===
        "cash";

      const transaction_number =
        generateTransactionNumber();

      const totalItems =
        settlementItems.reduce(
          (sum, item) =>
            sum +
            Number(
              item.item_qty ??
                item.quantity ??
                0
            ),
          0
        );

      const subtotal =
        settlementSubtotal;

      const discountAmount =
        0;

const additionalChargeAmount = settlementChargeAmount;

const additionalCharge =
  settlementSubtotal > 0
    ? (additionalChargeAmount / settlementSubtotal) * 100
    : 0;

      const couponDiscount =
        0;

const grandTotalRaw =
  subtotal + additionalChargeAmount;

      const roundOff =
        Math.round(
          grandTotalRaw
        ) -
        grandTotalRaw;

      const grandTotal =
        Math.round(
          grandTotalRaw
        );

      const serviceTypeName =
        table.service_type_name ||
        selectedService?.name ||
        settlementItems[0]?.service_type_name ||
        "Dine In";

      const payload = {
        transaction_number,

        customer_id: "",

        table_id:
          table.table_id ||
          table.id,

        table_name:
          table.table_name ||
          table.name,

        customer_name: "",

        service_type_name: serviceTypeName,

        customer_mobile: "",

        customer_gstin: "",

        bill_reference:
          settlement.reference || "",

        discount:
          Number(0).toFixed(2),

        coupon_code: "",

        coupon_discount:
          Number(
            couponDiscount
          ).toFixed(2),

        additional_charge:
          Number(
            additionalCharge
          ).toFixed(2),

        additional_charge_amount:
          Number(
            additionalChargeAmount
          ).toFixed(2),

        payment_mode: paymentMode,

        cash: Number(netCash).toFixed(2),

        online_cash: Number(onlineIn).toFixed(2),

        return_amount: Number(returnAmount).toFixed(2),

        cash_received: Number(cashIn).toFixed(2),

        round_off: Number(roundOff).toFixed(2),

        subtotal: Number(subtotal).toFixed(2),

        discount_amount: Number(discountAmount).toFixed(2),

        grand_total: Number(grandTotal).toFixed(2),

        total_items: totalItems,

        gst_bill:
          branchInfo?.gst_bill === "Yes" || branchInfo?.gst_bill === "1" || branchInfo?.gst_bill === 1
            ? "Yes"
            : "No",

        date:
          new Date().toISOString(),

        kot_items:
          settlementItems.map(
            (item) => {
              const livePrice = getItemRate(item, serviceTypeName);
              const qty = Number(item.item_qty ?? item.quantity ?? 0);
              return {
                item_name:
                  item.item_name ||
                  item.name ||
                  "",

                item_qty: qty,

                group_name:
                  item.group_name ||
                  item.group ||
                  "",

                item_price: livePrice.toFixed(2),

                total: (livePrice * qty).toFixed(2),

                day_srno:
                  item.day_srno ||
                  item.kot_day_srno ||
                  "",

                order_ref:
                  item.order_ref ||
                  "",
              };
            }
          ),
      };

      setProcessing(true);

      try {
        const res =
          await fetch(
            `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=billing_submit&username=${encodeURIComponent(
              username || ""
            )}&branch=${encodeURIComponent(
              branch || ""
            )}`,
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body:
                JSON.stringify(
                  payload
                ),
            }
          );

        const data =
          await res.json();

        const success =
          data?.status ===
            "success" ||
          data?.status === "ok" ||
          data?.status ===
            "inserted";

        if (!success) {
          alert(
            "Server error during settlement: " +
              (data?.message ||
                "Unknown error")
          );

          return false;
        }

        try {
          const discRes =
            await fetch(
              `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_approvals&branch=${encodeURIComponent(
                branch || ""
              )}`
            );

          const discData =
            await discRes.json();

          if (
            Array.isArray(
              discData
            )
          ) {
            const tableName =
              table.table_name ||
              table.name;

            const openRecords =
              discData.filter(
                (r) =>
                  r.table_name ===
                    tableName &&
                  (
                    r.approval_status ===
                      "Pending" ||
                    r.approval_status ===
                      "Approved"
                  )
              );

            for (
              const rec of openRecords
            ) {
              try {
                await fetch(
                  `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=discount_update`,
                  {
                    method:
                      "POST",

                    headers: {
                      "Content-Type":
                        "application/json",
                    },

                    body:
                      JSON.stringify(
                        {
                          id: rec.id,

                          approval:
                            "Rejected",

                          updated_by:
                            username,
                        }
                      ),
                  }
                );
              } catch (
                discountError
              ) {
                console.error(
                  "Discount update error:",
                  discountError
                );
              }
            }
          }
        } catch (
          discountError
        ) {
          console.error(
            "Failed to close discount records after settlement:",
            discountError
          );
        }

        return true;
      } catch (error) {
        console.error(
          "Settlement billing error:",
          error
        );

        alert(
          "Network error! Could not save settlement. Please check your connection."
        );

        return false;
      } finally {
        setProcessing(false);
      }
    };

  /* ============================================================
     COMPLETE SETTLEMENT
  ============================================================ */

    const handleFinalSettlement = async () => {
    if (!settlementModal.table || processing) return;

    const success = await submitSettlementBilling();
    if (!success) return; // modal open ga untundi, cashier correct cheyyochu

    setSettlementModal({ show: false, table: null });
    setSettlement({ cash: "", online: "", onlineMode: "", reference: "" });
    setAmountEdited(false);

    resetOrderState();
    await fetchTables();
  };

  /* ============================================================
     EYE ICON - ORDER AGAIN
  ============================================================ */

  const handleEyeAction =
    async (table) => {
      setTableActionModal({
        show: false,
        table: null,
      });

      setPrintActionModal({
        show: false,
        table: null,
      });

      await openTableForOrder(
        table
      );
    };

  /* ============================================================
     TABLE ACTION PRINT
  ============================================================ */

  const handlePrintAction =
    (table) => {
      setTableActionModal({
        show: false,
        table: null,
      });

      setPrintActionModal({
        show: true,
        table,
      });
    };

  /* ============================================================
     PRINT ACTION MODAL
  ============================================================ */

  const [
    printActionModal,
    setPrintActionModal,
  ] = useState({
    show: false,
    table: null,
  });

  /* ============================================================
     PRE-BILL
  ============================================================ */

  const handlePreBill =
    (table) => {
      setPrintActionModal({
        show: false,
        table: null,
      });

      goToCheckout(
        table,
        true
      );
    };

  /* ============================================================
     CHECKOUT
  ============================================================ */

  const handleCheckout =
    (table) => {
      setPrintActionModal({
        show: false,
        table: null,
      });

      goToCheckout(
        table,
        false
      );
    };

  /* ============================================================
     SEARCH FOCUS
  ============================================================ */

  useEffect(() => {
    if (
      selectedTable &&
      searchRef.current
    ) {
      searchRef.current.focus();
    }
  }, [
    selectedCategory,
    selectedTable,
  ]);

  /* ============================================================
     SHOW IMAGES
  ============================================================ */

  const showImages =
    branchInfo?.groups_items_icons ===
    "1";

  /* ============================================================
     TOTAL CURRENT NEW KOT
  ============================================================ */

  const currentKotTotal =
    kotItems.reduce(
      (sum, item) =>
        sum +
        Number(
          item.quantity || 0
        ) *
          Number(getItemRate(item)),
      0
    );

  const currentKotCount =
    kotItems.reduce(
      (sum, item) =>
        sum +
        Number(
          item.quantity || 0
        ),
      0
    );

  /* ============================================================
     SERVICE TYPE + TABLE SCREEN
  ============================================================ */

    const previousKotTotal = previousOrders.reduce(
    (sum, item) =>
      sum +
      Number(getItemRate(item)) *
        Number(item.item_qty ?? item.quantity ?? 0),
    0
  );

  const grandKotTotal = previousKotTotal + currentKotTotal;

  const renderServiceAndTables =
    () => {
      const serviceEnabled =
        branchInfo?.service_type_show ===
        "1";

      return (
        <div className="w-full max-w-7xl mx-auto space-y-4">

          {serviceEnabled && serviceTypes.length > 0 ? (
            serviceTypes.map((service) => {
              const serviceTables = tables.filter(
                (t) =>
                  String(t.service_type_name || "").trim().toLowerCase() ===
                  String(service.name || "").trim().toLowerCase()
              );

              if (serviceTables.length === 0) return null;

              return (
                <div
                  key={service.id || service.name}
                  className="bg-white border border-gray-200 rounded-2xl shadow-sm p-4 mb-4"
                >
                  <div className="flex items-center justify-between mb-3 border-b border-gray-100 pb-2">
                    <h2 className="text-xs font-extrabold text-blue-900 uppercase tracking-wide flex items-center gap-1.5">
                      <MdTableBar className="text-emerald-600 text-sm" />
                      {service.name}
                    </h2>
                    <span className="text-[10px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full font-bold">
                      {serviceTables.length} Tables
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
                    {serviceTables.map((table) => {
                      const occupied =
                        table.status === "Occupied";
                      const summary =
                        tableSummary[table.name];

                      return (
                        <div
                          key={table.table_id || table.id}
                          className={`rounded-xl border p-2.5 transition shadow-sm flex flex-col justify-between ${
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
                              <MdTableBar className="text-xs" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-black text-xs sm:text-sm text-gray-900 truncate">
                                {table.name}
                              </div>
                              {occupied && table.raw?.room_no && (
                                <div className="text-[9px] font-bold text-blue-700 truncate">
                                  Room {table.raw.room_no}
                                </div>
                              )}
                            </div>
                          </div>

                          {occupied && (
                            <div className="bg-white rounded-lg border border-red-200 p-1 mb-2 text-[9px]">
                              <div className="flex justify-between text-gray-500 px-0.5">
                                <span>{summary?.itemCount ?? 0} items</span>
                                <strong className="text-red-700">
                                  ₹{Number(summary?.totalVal || 0).toFixed(0)}
                                </strong>
                              </div>
                            </div>
                          )}

                          {occupied && kotStatusByTable[table.name]?.statusCounts && (
                            <div className="flex flex-wrap gap-1 mb-2">
                              {Object.entries(kotStatusByTable[table.name].statusCounts).map(([status, count]) => (
                                <span
                                  key={status}
                                  title={status}
                                  className="text-[8px] leading-none font-bold text-white px-1.5 py-1 rounded-full"
                                  style={{ backgroundColor: statusColors[status] || "#64748b" }}
                                >
                                  {count} {shortStatusLabel[status] || status}
                                </span>
                              ))}
                            </div>
                          )}

                          {!occupied ? (
                            <button
                              onClick={() =>
                                handleTableClick(table)
                              }
                              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer shadow-xs"
                            >
                              <MdAdd className="text-sm" />
                              Order
                            </button>
                          ) : (
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                title="Order Again / Add KOT"
                                onClick={() =>
                                  handleEyeAction(table)
                                }
                                className="py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-extrabold flex items-center justify-center transition shadow-xs cursor-pointer"
                              >
                                <FaEye className="text-sm" />
                              </button>

                              <button
                                title="Pre-Bill / Checkout / Settlement"
                                onClick={() =>
                                  handlePrintAction(table)
                                }
                                className="py-2.5 bg-gray-800 hover:bg-gray-900 text-white rounded-lg text-xs font-extrabold flex items-center justify-center transition shadow-xs cursor-pointer"
                              >
                                <FaPrint className="text-sm" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-extrabold text-gray-900 flex items-center gap-2">
                  <MdTableBar className="text-emerald-600 text-lg" />
                  Tables
                </h2>
              </div>

              {loadingTables ? (
                <div className="py-16 text-center">
                  <div className="inline-block w-8 h-8 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
                  <p className="text-xs text-gray-500 mt-3">Loading tables...</p>
                </div>
              ) : tables.length === 0 ? (
                <div className="py-16 text-center">
                  <MdTableBar className="text-5xl text-gray-300 mx-auto" />
                  <p className="text-sm text-gray-500 font-semibold mt-3">No tables found</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
                  {tables.map((table) => {
                    const occupied = table.status === "Occupied";
                    const summary = tableSummary[table.name];

                    return (
                      <div
                        key={table.table_id || table.id}
                        className={`rounded-xl border p-2.5 transition shadow-sm flex flex-col justify-between ${
                          occupied
                            ? "bg-red-50 border-red-300"
                            : "bg-emerald-50/50 border-emerald-200 hover:border-emerald-400"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              occupied ? "bg-red-600 text-white" : "bg-emerald-600 text-white"
                            }`}
                          >
                            <MdTableBar className="text-xs" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-black text-xs sm:text-sm text-gray-900 truncate">
                              {table.name}
                            </div>
                          </div>
                        </div>

                        {occupied && (
                          <div className="bg-white rounded-lg border border-red-200 p-1 mb-2 text-[9px]">
                            <div className="flex justify-between text-gray-500 px-0.5">
                              <span>{summary?.itemCount ?? 0} items</span>
                              <strong className="text-red-700">
                                ₹{Number(summary?.totalVal || 0).toFixed(0)}
                              </strong>
                            </div>
                          </div>
                        )}

                        {occupied && kotStatusByTable[table.name]?.statusCounts && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {Object.entries(kotStatusByTable[table.name].statusCounts).map(([status, count]) => (
                              <span
                                key={status}
                                title={status}
                                className="text-[8px] leading-none font-bold text-white px-1.5 py-1 rounded-full"
                                style={{ backgroundColor: statusColors[status] || "#64748b" }}
                              >
                                {count} {shortStatusLabel[status] || status}
                              </span>
                            ))}
                          </div>
                        )}

                        {!occupied ? (
                          <button
                            onClick={() => handleTableClick(table)}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer shadow-xs"
                          >
                            <MdAdd className="text-sm" />
                            Order
                          </button>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              title="Order Again / Add KOT"
                              onClick={() => handleEyeAction(table)}
                              className="py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-extrabold flex items-center justify-center transition shadow-xs cursor-pointer"
                            >
                              <FaEye className="text-sm" />
                            </button>
                            <button
                              title="Pre-Bill / Checkout / Settlement"
                              onClick={() => handlePrintAction(table)}
                              className="py-2.5 bg-gray-800 hover:bg-gray-900 text-white rounded-lg text-xs font-extrabold flex items-center justify-center transition shadow-xs cursor-pointer"
                            >
                              <FaPrint className="text-sm" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>
      );
    };

  /* ============================================================
     ORDER SCREEN
  ============================================================ */

  const renderOrderScreen =
    () => (
      <div className="w-full max-w-[1600px] mx-auto">

        {/* TOP BAR WITH ACTIVE TABLE & SERVICE TYPE INDICATOR */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-3 mb-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2">

          <div className="flex items-center gap-3">

            <button
              onClick={() => {
                if (
                  kotItems.length > 0
                ) {
                  const confirmBack =
                    window.confirm(
                      "Going back will clear the current unsaved KOT. Continue?"
                    );

                  if (
                    !confirmBack
                  ) {
                    return;
                  }
                }

                resetOrderState();
              }}
              className="w-9 h-9 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 shrink-0 cursor-pointer"
              title="Back to tables"
            >
              <MdArrowBack />
            </button>

            {/* ACTIVE TABLE & SERVICE TYPE BADGE */}
            <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-300 px-3.5 py-1.5 rounded-xl">
              <MdTableBar className="text-emerald-700 text-xl" />
              <div>
                <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide leading-none">
                  Active Table & Service Type
                </div>
                <div className="text-sm font-black text-emerald-950 mt-0.5">
                  {selectedTable?.name} {selectedService ? `(${selectedService.name})` : ""}
                </div>
              </div>
            </div>

          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-500">
              {currentTime.toLocaleTimeString()}
            </span>
          </div>

        </div>

        {/* MAIN */}
        <div className="grid grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)_350px] gap-3">

          {/* CATEGORIES */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-2 flex flex-col">

            <div className="px-2 py-2 border-b border-gray-100 mb-1">
              <button
                onClick={() => {
                  if (kotItems.length > 0) {}
                  resetOrderState();
                }}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-sm mb-2 cursor-pointer"
              >
                <MdArrowBack className="text-sm" />
                {selectedTable?.name} {selectedService ? `(${selectedService.name})` : ""}
              </button>

              <h3 className="text-xs font-extrabold text-gray-800">
                Categories
              </h3>
            </div>

            <div className="flex xl:flex-col gap-1.5 overflow-x-auto xl:overflow-x-visible xl:overflow-y-auto max-h-[70vh] py-1">

              <button
                onClick={() =>
                  handleSelectCategory(
                    null
                  )
                }
                className={`shrink-0 xl:w-full px-3 py-2.5 rounded-lg text-left text-xs font-bold border cursor-pointer ${
                  !selectedCategory
                    ? "bg-emerald-600 text-white border-emerald-700"
                    : "bg-gray-50 text-gray-800 border-gray-200 hover:bg-emerald-50"
                }`}
              >
                All Items
                <span className="float-right">
                  ({items.length})
                </span>
              </button>

              {categories
                .filter(
                  (cat) =>
                    items.filter(
                      (item) =>
                        item.group ===
                        cat.item_name
                    ).length >
                    0
                )
                .map(
                  (cat) => {
                    const count =
                      items.filter(
                        (item) =>
                          item.group ===
                          cat.item_name
                      ).length;

                    const active =
                      selectedCategory?.item_name ===
                      cat.item_name;

                    return (
                      <button
                        key={cat.id}
                        onClick={() =>
                          handleSelectCategory(
                            cat
                          )
                        }
                        className={`shrink-0 xl:w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left border cursor-pointer ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-700"
                            : "bg-gray-50 text-gray-800 border-gray-200 hover:bg-emerald-50"
                        }`}
                      >

                        {showImages &&
                          cat.icon && (
                            <img
                              src={`${GROUP_IMAGE_BASE}/${cat.icon}`}
                              alt={
                                cat.item_name
                              }
                              className="w-7 h-7 object-contain"
                            />
                          )}

                        <span className="text-xs font-bold flex-1 truncate">
                          {
                            cat.item_name
                          }
                        </span>

                        <span className="text-[10px] opacity-70">
                          ({count})
                        </span>

                      </button>
                    );
                  }
                )}

            </div>

          </div>

          {/* ITEMS */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-3 min-w-0">

            {/* SEARCH */}
            <div className="flex flex-col sm:flex-row gap-2 mb-3">

              <div className="relative flex-1">

                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />

                <input
                  ref={searchRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(
                      e.target.value
                    );
                    setShortcutTerm(
                      ""
                    );
                  }}
                  placeholder="Search item name..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-300 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
                />

              </div>

              <div className="relative flex-1">

                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />

                <input
                  type="text"
                  value={
                    shortcutTerm
                  }
                  onChange={(e) => {
                    setShortcutTerm(
                      e.target.value
                    );
                    setSearchTerm(
                      ""
                    );
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key ===
                        "Enter" &&
                      filteredItems.length >
                        0
                    ) {
                      e.preventDefault();

                      handleAddItem(
                        filteredItems[0]
                      );

                      setShortcutTerm(
                        ""
                      );
                    }
                  }}
                  placeholder="Search shortcut..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-300 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
                />

              </div>

            </div>

            {/* MOBILE ORDER BUTTON */}
            {kotItems.length >
              0 && (
              <button
                onClick={() =>
                  setShowKotDetails(
                    true
                  )
                }
                className="xl:hidden w-full mb-3 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold cursor-pointer"
              >
                View Current KOT ·{" "}
                {currentKotCount} items · ₹
                {currentKotTotal.toFixed(
                  2
                )}
              </button>
            )}

            {/* ITEMS GRID */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-2 max-h-[75vh] overflow-y-auto">

              {!hasBrowsedItems &&
              !searchTerm &&
              !shortcutTerm ? (
                <div className="col-span-full py-16 text-center">

                  <MdRestaurant className="text-5xl text-gray-300 mx-auto" />

                  <p className="text-sm text-gray-500 mt-3">
                    Select a category or search for an item to get started
                  </p>

                </div>
              ) : (
                <>
                  {filteredItems.map(
                    (item) => {
                      const active =
                        String(
                          selectedItem
                        ) ===
                        String(
                          item.id
                        );

                      return (
                        <button
                          key={
                            item.id
                          }
                          onClick={() =>
                            handleAddItem(
                              item
                            )
                          }
                          className={`text-left rounded-xl border overflow-hidden bg-white shadow-sm transition cursor-pointer ${
                            active
                              ? "border-emerald-600 ring-2 ring-emerald-200"
                              : "border-gray-200 hover:border-emerald-400"
                          }`}
                        >

                          {showImages && (
                            <div className="h-20 bg-gray-50 flex items-center justify-center">

                              {item.item_img ? (
                                <img
                                  src={`${ITEM_IMAGE_BASE}/${item.item_img}`}
                                  alt={
                                    item.item_name
                                  }
                                  className="max-h-full max-w-full object-contain"
                                />
                              ) : (
                                <MdRestaurant className="text-3xl text-gray-300" />
                              )}

                            </div>
                          )}

                          <div
                            className={`p-2 ${
                              showImages
                                ? ""
                                : "min-h-[80px] flex flex-col justify-center"
                            }`}
                          >

                            <div className="text-xs font-extrabold text-gray-900 leading-tight">
                              {
                                item.item_name
                              }
                            </div>

                            <div className="text-[11px] font-bold text-emerald-700 mt-1">
                              ₹
                              {Number(
                                getItemRate(item)
                              ).toFixed(
                                2
                              )}
                            </div>

                          </div>

                        </button>
                      );
                    }
                  )}

                  {filteredItems.length ===
                    0 && (
                    <div className="col-span-full py-16 text-center">

                      <MdRestaurant className="text-5xl text-gray-300 mx-auto" />

                      <p className="text-sm text-gray-500 mt-3">
                        No items found
                      </p>

                    </div>
                  )}
                </>
              )}

            </div>

          </div>

          {/* CURRENT KOT */}
          <div className="hidden xl:flex bg-white rounded-xl border border-gray-200 shadow-sm p-3 flex-col h-[calc(100vh-100px)]">

            {/* ACTIVE KOT */}
            {previousOrders.length > 0 && (
              <div className="bg-orange-50 border border-orange-300 rounded-xl p-3 mb-3 shrink-0">
                <div className="text-xs font-extrabold text-orange-900 mb-2">
                  Active KOT ({selectedService?.name || ""})
                </div>

                <div className="max-h-32 overflow-y-auto space-y-1">
                  {previousOrders.map((item, index) => (
                    <div
                      key={index}
                      className="flex justify-between gap-2 bg-white border border-orange-200 rounded-lg p-2"
                    >
                      <span className="text-[11px] font-semibold text-gray-800">
                        {item.item_name}
                        {item.remark_prod && ` (${item.remark_prod})`}
                        <span className="block text-[10px] text-orange-700">
                          ₹{Number(getItemRate(item)).toFixed(2)} each
                        </span>
                      </span>

                      <span className="text-[10px] font-bold bg-orange-600 text-white px-1.5 py-0.5 rounded h-fit">
                        × {item.item_qty ?? item.quantity ?? 0}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between border-t border-orange-200 mt-2 pt-2 text-xs font-extrabold text-orange-900">
                  <span>Already ordered total</span>
                  <span>₹{previousKotTotal.toFixed(2)}</span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-gray-200 pb-2 mb-2 shrink-0">

              <h3 className="text-sm font-extrabold text-blue-900">
                New KOT ({selectedService?.name || ""})
              </h3>

              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-1 rounded-full font-bold">
                {currentKotCount} items
              </span>

            </div>

            {/* NEW KOT ITEMS */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">

              {kotItems.length ===
                0 ? (
                <div className="py-16 text-center">

                  <MdRestaurant className="text-4xl text-gray-300 mx-auto" />

                  <p className="text-xs text-gray-500 mt-2">
                    No new items added
                  </p>

                </div>
              ) : (
                kotItems.map(
                  (item) => (
                    <div
                      key={
                        item.id
                      }
                      className="bg-gray-50 border border-gray-200 rounded-xl p-2.5"
                    >

                      <div className="flex justify-between gap-2">

                        <div className="flex-1 min-w-0">

                          <div className="text-xs font-bold text-gray-900">
                            {item.name}
                          </div>

                            <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                            ₹{Number(getItemRate(item)).toFixed(2)} × {item.quantity} = ₹
                            {(Number(getItemRate(item)) * Number(item.quantity || 0)).toFixed(2)}
                          </div>

                        </div>

                        <div className="flex items-center gap-1">

                          <button
                            onClick={() =>
                              handleDecrease(
                                item
                              )
                            }
                            className="w-7 h-7 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer"
                          >
                            -
                          </button>

                          <span className="w-6 text-center text-xs font-extrabold">
                            {
                              item.quantity
                            }
                          </span>

                          <button
                            onClick={() =>
                              handleIncrease(
                                item
                              )
                            }
                            className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                          >
                            +
                          </button>

                        </div>

                      </div>

                      <button
                        onClick={() => {
                          fetchSpecialNotes(
                            item.name
                          );

                          setKotItems(
                            (prev) =>
                              prev.map(
                                (
                                  i
                                ) =>
                                  i.id ===
                                  item.id
                                    ? {
                                        ...i,
                                        showRemark:
                                          !i.showRemark,
                                      }
                                    : i
                              )
                          );
                        }}
                        className="text-[10px] text-blue-600 font-bold mt-2 hover:underline cursor-pointer"
                      >
                        {item.showRemark
                          ? "Hide Remark"
                          : "+ Remark"}
                      </button>

                      {item.showRemark && (
                        <>
                          <input
                            list={`notes-${item.id}`}
                            type="text"
                            value={
                              item.remark_prod ||
                              ""
                            }
                            onChange={(
                              e
                            ) =>
                              setKotItems(
                                (
                                  prev
                                ) =>
                                  prev.map(
                                    (
                                      i
                                    ) =>
                                      i.id ===
                                      item.id
                                        ? {
                                            ...i,
                                            remark_prod:
                                              e.target.value,
                                          }
                                        : i
                                  )
                              )
                            }
                            onFocus={() =>
                              fetchSpecialNotes(
                                item.name
                              )
                            }
                            placeholder="Enter remark"
                            className="w-full mt-2 px-2 py-1.5 rounded-lg border border-gray-300 text-xs"
                          />

                          <datalist
                            id={`notes-${item.id}`}
                          >
                            {(
                              specialNotes[
                                item.name
                              ] ||
                              []
                            ).map(
                              (
                                note
                              ) => (
                                <option
                                  key={
                                    note.id
                                  }
                                  value={
                                    note.note
                                  }
                                />
                              )
                            )}
                          </datalist>
                        </>
                      )}

                    </div>
                  )
                )
              )}

            </div>

            {/* TOTAL */}
            <div className="border-t border-gray-200 pt-3 mt-2 shrink-0">

                            <div className="flex justify-between text-xs font-bold text-gray-500 mb-1">
                <span>Total Items</span>
                <span>{currentKotCount}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-gray-900 mb-1">
                <span>Total</span>
                <span>₹{currentKotTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-blue-900 mb-3">
                <span>Grand total (all orders)</span>
                <span>₹{grandKotTotal.toFixed(2)}</span>
              </div>

              {/* WIFI */}
              {branchInfo?.wifi_print ===
                "1" && (
                <button
                  onClick={
                    handleWifiPrint
                  }
                  disabled={
                    processing ||
                    kotItems.length ===
                      0
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white mb-2 cursor-pointer transition ${
                    processing ||
                    kotItems.length ===
                      0
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  🖨️ WiFi Print
                </button>
              )}

              {/* BLUETOOTH */}
              {(branchInfo?.bluetooth_print ===
                "1" ||
                branchInfo?.bluetooth_print ===
                  1) && (
                <button
                  onClick={
                    handleBluetoothPrint
                  }
                  disabled={
                    processing ||
                    kotItems.length ===
                      0
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white mb-2 cursor-pointer transition ${
                    processing ||
                    kotItems.length ===
                      0
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-orange-600 hover:bg-orange-700"
                  }`}
                >
                  📶 Bluetooth Print
                </button>
              )}

              {/* NORMAL KOT */}
              <button
                onClick={
                  handleFinalizeKOT
                }
                disabled={
                  processing ||
                  kotItems.length ===
                    0
                }
                className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer transition ${
                  processing ||
                  kotItems.length ===
                    0
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {processing
                  ? "Processing..."
                  : "Finalize & Print KOT"}
              </button>

            </div>

          </div>

        </div>

      </div>
    );

  /* ============================================================
     MOBILE KOT MODAL
  ============================================================ */

  const renderMobileKot =
    () => {
      if (!showKotDetails) {
        return null;
      }

      return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">

          <div className="bg-white w-full max-h-[90vh] rounded-t-2xl p-4 flex flex-col">

            <div className="flex items-center justify-between border-b pb-3 mb-3">

              <h2 className="text-sm font-extrabold text-blue-900">
                KOT ·{" "}
                {selectedTable?.name} {selectedService ? `(${selectedService.name})` : ""}
              </h2>

              <button
                onClick={() =>
                  setShowKotDetails(
                    false
                  )
                }
                className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <MdClose />
              </button>

            </div>

                        {previousOrders.length > 0 && (
              <div className="bg-orange-50 border border-orange-300 rounded-xl p-3 mb-3">
                <div className="text-xs font-extrabold text-orange-900 mb-2">
                  Active KOT ({selectedService?.name || ""})
                </div>

                <div className="max-h-32 overflow-y-auto">
                  {previousOrders.map((item, index) => (
                    <div
                      key={index}
                      className="flex justify-between bg-white border border-orange-200 rounded-lg p-2 mb-1"
                    >
                      <span className="text-xs">
                        {item.item_name}
                        <span className="block text-[10px] text-orange-700">
                          ₹{Number(getItemRate(item)).toFixed(2)} each
                        </span>
                      </span>

                      <span className="text-[10px] bg-orange-600 text-white px-2 py-0.5 rounded h-fit">
                        × {item.item_qty ?? item.quantity ?? 0}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between border-t border-orange-200 mt-2 pt-2 text-xs font-extrabold text-orange-900">
                  <span>Already ordered total</span>
                  <span>₹{previousKotTotal.toFixed(2)}</span>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto">
            
              {kotItems.map(
                (item) => (
                  <div
                    key={
                      item.id
                    }
                    className="bg-gray-50 border rounded-xl p-3 mb-2"
                  >

                    <div className="flex justify-between items-center">

                      <div>
                        <div className="text-xs font-bold">{item.name}</div>
                        <div className="text-[11px] font-semibold text-emerald-700">
                          ₹{Number(getItemRate(item)).toFixed(2)} × {item.quantity} = ₹
                          {(Number(getItemRate(item)) * Number(item.quantity || 0)).toFixed(2)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">

                        <button
                          onClick={() =>
                            handleDecrease(
                              item
                            )
                          }
                          className="w-7 h-7 bg-red-600 text-white rounded-lg font-bold cursor-pointer"
                        >
                          -
                        </button>

                        <span className="font-bold text-xs">
                          {
                            item.quantity
                          }
                        </span>

                        <button
                          onClick={() =>
                            handleIncrease(
                              item
                            )
                          }
                          className="w-7 h-7 bg-emerald-600 text-white rounded-lg font-bold cursor-pointer"
                        >
                          +
                        </button>

                      </div>

                    </div>

                    <input
                      list={`mobile-notes-${item.id}`}
                      value={
                        item.remark_prod ||
                        ""
                      }
                      onChange={(
                        e
                      ) =>
                        setKotItems(
                          (prev) =>
                            prev.map(
                              (
                                i
                              ) =>
                                i.id ===
                                item.id
                                  ? {
                                      ...i,
                                      remark_prod:
                                        e.target.value,
                                    }
                                  : i
                            )
                        )
                      }
                      onFocus={() =>
                        fetchSpecialNotes(
                          item.name
                        )
                      }
                      placeholder="Enter remark"
                      className="w-full mt-2 px-2 py-2 border rounded-lg text-xs"
                    />

                    <datalist
                      id={`mobile-notes-${item.id}`}
                    >
                      {(
                        specialNotes[
                          item.name
                        ] ||
                        []
                      ).map(
                        (
                          note
                        ) => (
                          <option
                            key={
                              note.id
                            }
                            value={
                              note.note
                            }
                          />
                        )
                      )}
                    </datalist>

                  </div>
                )
              )}

            </div>

            <div className="border-t pt-3 space-y-2">

              <div className="flex justify-between text-xs font-bold text-gray-500">
                <span>Total Items</span>
                <span>{currentKotCount}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold">
                <span>Total</span>
                <span>₹{currentKotTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-blue-900 mb-1">
                <span>Grand total (all orders)</span>
                <span>₹{grandKotTotal.toFixed(2)}</span>
              </div>

              {/* MOBILE RESPONSIVE WIFI PRINT BUTTON */}
              {branchInfo?.wifi_print === "1" && (
                <button
                  onClick={handleWifiPrint}
                  disabled={processing || kotItems.length === 0}
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer transition ${
                    processing || kotItems.length === 0
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  🖨️ WiFi Print
                </button>
              )}

              {/* MOBILE RESPONSIVE BLUETOOTH PRINT BUTTON */}
              {(branchInfo?.bluetooth_print === "1" || branchInfo?.bluetooth_print === 1) && (
                <button
                  onClick={handleBluetoothPrint}
                  disabled={processing || kotItems.length === 0}
                  className={`w-full py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer transition ${
                    processing || kotItems.length === 0
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-orange-600 hover:bg-orange-700"
                  }`}
                >
                  📶 Bluetooth Print
                </button>
              )}

              <button
                onClick={
                  handleFinalizeKOT
                }
                disabled={
                  processing ||
                  kotItems.length ===
                    0
                }
                className="w-full py-3 bg-blue-600 text-white rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Finalize & Print KOT
              </button>

            </div>

          </div>

        </div>
      );
    };

  /* ============================================================
     OCCUPIED TABLE ACTION MODAL
  ============================================================ */

  const renderTableActionModal =
    () => {
      if (
        !tableActionModal.show
      ) {
        return null;
      }

      const table =
        tableActionModal.table;

      return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">

          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-5">

            <div className="flex items-center justify-between mb-2">

              <div>

                <h2 className="text-lg font-extrabold text-blue-900">
                  Table{" "}
                  {table?.name}
                </h2>

                <p className="text-xs text-gray-500">
                  This table is currently occupied.
                </p>

              </div>

              <button
                onClick={() =>
                  setTableActionModal({
                    show: false,
                    table: null,
                  })
                }
                className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center cursor-pointer"
              >
                <MdClose />
              </button>

            </div>

            <div className="grid grid-cols-2 gap-3 mt-5">

              <button
                onClick={() =>
                  handleEyeAction(
                    table
                  )
                }
                className="p-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm flex flex-col items-center gap-2 cursor-pointer"
              >
                <FaEye className="text-xl" />

                Order Again

                <span className="text-[10px] text-blue-100">
                  Add another KOT
                </span>
              </button>

              <button
                onClick={() =>
                  handlePrintAction(
                    table
                  )
                }
                className="p-4 rounded-xl bg-gray-800 hover:bg-gray-900 text-white font-extrabold text-sm flex flex-col items-center gap-2 cursor-pointer"
              >
                <FaPrint className="text-xl" />

                Print / Bill

                <span className="text-[10px] text-gray-300">
                  Pre-Bill / Checkout / Settlement
                </span>
              </button>

            </div>

            <button
              onClick={() =>
                setTableActionModal({
                  show: false,
                  table: null,
                })
              }
              className="w-full mt-3 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>

          </div>

        </div>
      );
    };

  /* ============================================================
     PRINT / BILL ACTION MODAL
  ============================================================ */

  const renderPrintActionModal =
    () => {
      if (
        !printActionModal.show
      ) {
        return null;
      }

      const table =
        printActionModal.table;

      return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">

          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-5">

            <div className="flex items-center justify-between">

              <div>

                <h2 className="text-lg font-extrabold text-blue-900">
                  Table{" "}
                  {table?.name}
                </h2>

                <p className="text-xs text-gray-500 mt-1">
                  Select what you want to do.
                </p>

              </div>

              <button
                onClick={() =>
                  setPrintActionModal({
                    show: false,
                    table: null,
                  })
                }
                className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center cursor-pointer"
              >
                <MdClose />
              </button>

            </div>

            <div className="space-y-2 mt-5">

              {/* ORDER AGAIN */}
              <button
                onClick={() =>
                  handleEyeAction(
                    table
                  )
                }
                className="w-full p-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-3 text-left cursor-pointer"
              >

                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <FaEye className="text-lg" />
                </div>

                <div>
                  <div className="font-extrabold text-sm">
                    Order Again
                  </div>

                  <div className="text-[10px] text-blue-100">
                    Add another KOT to this table
                  </div>
                </div>

              </button>

              {/* PRE-BILL */}
              {(branchInfo?.pre_bill ===
                1 ||
                branchInfo?.pre_bill ===
                  "1" ||
                branchInfo?.pre_bill ===
                  "Yes") && (
                <button
                  onClick={() =>
                    handlePreBill(
                      table
                    )
                  }
                  className="w-full p-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white flex items-center gap-3 text-left cursor-pointer"
                >

                  <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                    📄
                  </div>

                  <div>
                    <div className="font-extrabold text-sm">
                      Pre-Bill
                    </div>

                    <div className="text-[10px] text-amber-100">
                      Print a pre-bill without settlement
                    </div>
                  </div>

                </button>
              )}

              {/* CHECKOUT */}
              {loginType !==
                "4" && (
                <button
                  onClick={() =>
                    handleCheckout(
                      table
                    )
                  }
                  className="w-full p-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-3 text-left cursor-pointer"
                >

                  <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                    💳
                  </div>

                  <div>
                    <div className="font-extrabold text-sm">
                      Checkout
                    </div>

                    <div className="text-[10px] text-emerald-100">
                      Open complete checkout screen
                    </div>
                  </div>

                </button>
              )}

              {/* SETTLEMENT */}
              <button
                onClick={() =>
                  openSettlement(
                    table
                  )
                }
                className="w-full p-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-3 text-left cursor-pointer"
              >

                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <FaMoneyBillWave />
                </div>

                <div>
                  <div className="font-extrabold text-sm">
                    Settlement
                  </div>

                  <div className="text-[10px] text-blue-100">
                    Take payment and settle the table directly
                  </div>
                </div>

              </button>

            </div>

            <button
              onClick={() =>
                setPrintActionModal({
                  show: false,
                  table: null,
                })
              }
              className="w-full mt-3 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>

          </div>

        </div>
      );
    };

  /* ============================================================
     SETTLEMENT MODAL
  ============================================================ */

  const renderSettlementModal =
    () => {
      if (
        !settlementModal.show
      ) {
        return null;
      }

      const table =
        settlementModal.table;

      const targetSvc = table?.service_type_name || selectedService?.name;
      const total =
        settlementGrandTotal;

      return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">

          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[95vh]">

            {/* HEADER WITH TABLE NAME & SERVICE TYPE */}
            <div className="bg-blue-700 text-white p-4 shrink-0">

              <div className="flex items-center justify-between">

                <div>

                  <h2 className="text-base font-extrabold">
                    Settlement
                  </h2>

                  <p className="text-[11px] text-blue-100 mt-0.5">
                    Table:{" "}
                    <strong>{table?.name}</strong> ({targetSvc || "Dine In"})
                  </p>

                </div>

                <button
                  onClick={() =>
                    setSettlementModal({
                      show: false,
                      table: null,
                    })
                  }
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <MdClose />
                </button>

              </div>

            </div>

            {/* BODY - RESPONSIVE & SCROLLABLE */}
            <div className="p-4 overflow-y-auto flex-1 space-y-3">

              {/* BILL SUMMARY & ITEMS BREAKDOWN */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">

                <div className="flex justify-between text-xs text-gray-500 mb-2 pb-2 border-b border-gray-200">
                  <span>Item / Qty</span>
                  <span>Rate / Total</span>
                </div>

                {settlementLoading ? (
                  <div className="py-4 text-center">
                    <div className="w-5 h-5 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
                  </div>
                ) : settlementItems.length === 0 ? (
                  <div className="text-xs text-gray-500 text-center py-2">No active items</div>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {settlementItems.map((item, idx) => {
                      const itemRate = getItemRate(item, targetSvc);
                      const qty = Number(item.item_qty ?? item.quantity ?? 0);
                      const lineTotal = itemRate * qty;
                      return (
                        <div key={idx} className="flex justify-between items-center text-xs bg-white p-2 rounded-lg border border-gray-100">
                          <div>
                            <span className="font-extrabold text-gray-900">{item.item_name || item.name}</span>
                            <span className="text-gray-500 text-[10px] ml-1.5">× {qty}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-gray-500 text-[10px] mr-2">₹{itemRate.toFixed(2)}</span>
                            <strong className="text-emerald-700 font-bold">₹{lineTotal.toFixed(2)}</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}


                <div className="flex justify-between text-xs text-gray-600 mt-3">
                  <span>Subtotal</span>
                  <span>₹{settlementSubtotal.toFixed(2)}</span>
                </div>

                {settlementChargeAmount > 0 && (
                  <div className="flex justify-between text-xs text-gray-600 mt-1">
                    <span>
                      Additional Charge
                      {String(chargeType) === "0" ? "" : ` (${chargePercent}%)`}
                    </span>
                    <span>+₹{settlementChargeAmount.toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between text-base font-extrabold text-gray-900 mt-3 pt-2 border-t border-gray-200">
                  <span>
                    Grand Total
                  </span>

                  <span className="text-blue-700">
                    ₹
                    {total.toFixed(
                      2
                    )}
                  </span>
                </div>

              </div>

              {settlementLoading ? (
                <div className="py-4 text-center">
                  <p className="text-xs text-gray-500">Calculating settlement...</p>
                </div>
              ) : settlementItems.length === 0 ? null : (
                <>

                {/* ADDITIONAL CHARGE */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-extrabold text-gray-700 mb-1.5">
                        Additional Charge (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={chargePctDisplay}
                        onChange={(e) => onChargePercentChange(e.target.value)}
                        placeholder="%"
                        className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-blue-300 ${
                          String(chargeType) === "1" ? "border-blue-500" : "border-gray-300"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-gray-700 mb-1.5">
                        Additional Charge (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={chargeAmtDisplay}
                        onChange={(e) => onChargeAmountChange(e.target.value)}
                        placeholder="₹"
                        className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-blue-300 ${
                          String(chargeType) === "0" ? "border-blue-500" : "border-gray-300"
                        }`}
                      />
                    </div>
                  </div>


                  {/* CASH RECEIVED */}
                  <div>
                    <label className="block text-xs font-extrabold text-gray-700 mb-1.5">
                      Cash Received
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settlement.cash}
                      onChange={(e) => {
                        setAmountEdited(true);
                        setSettlement((prev) => ({ ...prev, cash: e.target.value }));
                      }}
                      placeholder="Cash amount"
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-base font-extrabold outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>

                                    {/* ONLINE RECEIVED */}
                  <div>
                    <label className="block text-xs font-extrabold text-gray-700 mb-1.5">
                      Online Received
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settlement.online}
                      onChange={(e) =>
                        setSettlement((prev) => ({ ...prev, online: e.target.value }))
                      }
                      placeholder="Online amount"
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-base font-extrabold outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>

                  {/* ONLINE MODE - RADIO BUTTON GROUP */}
                  <div>
                    <label className="block text-xs font-extrabold text-gray-700 mb-2">
                      Online Payment Mode
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {onlineModes.map((mode) => {
                        const isSelected = settlement.onlineMode === mode.name;
                        return (
                          <label
                            key={mode.id}
                            className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                              isSelected
                                ? "bg-blue-50 border-blue-600 ring-1 ring-blue-600 text-blue-900 font-bold"
                                : "bg-white border-gray-200 hover:bg-gray-50 text-gray-700"
                            }`}
                          >
                            <input
                              type="radio"
                              name="settlementOnlineMode"
                              value={mode.name}
                              checked={isSelected}
                              onChange={(e) =>
                                setSettlement((prev) => ({
                                  ...prev,
                                  onlineMode: e.target.value,
                                }))
                              }
                              className="w-4 h-4 text-blue-600 accent-blue-600 cursor-pointer"
                            />
                            <span className="text-xs truncate">{mode.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setAmountEdited(false);
                        setSettlement((prev) => ({ ...prev, online: "" }));
                      }}
                      className="py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-extrabold hover:bg-blue-100 cursor-pointer"
                    >
                      Full Cash ₹{total.toFixed(2)}
                    </button>
                    <button
                      onClick={() => {
                        setAmountEdited(true);
                        setSettlement((prev) => ({ ...prev, cash: "", online: "" }));
                      }}
                      className="py-1.5 rounded-lg bg-gray-100 text-gray-700 border border-gray-200 text-xs font-extrabold hover:bg-gray-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  {/* REFERENCE (only when online used) */}
                  {onlineIn > 0 && (
                    <div>
                      <label className="block text-xs font-extrabold text-gray-700 mb-1.5">
                        Payment Reference
                      </label>
                      <input
                        type="text"
                        value={settlement.reference}
                        onChange={(e) =>
                          setSettlement((prev) => ({ ...prev, reference: e.target.value }))
                        }
                        placeholder="UPI / Card / Transaction reference"
                        className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-xs outline-none focus:ring-2 focus:ring-blue-300"
                      />
                    </div>
                  )}

                  {/* SUMMARY */}
                  <div className="mt-4 bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Bill</span>
                      <strong>₹{total.toFixed(2)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Cash Received</span>
                      <strong>₹{cashIn.toFixed(2)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Online Received</span>
                      <strong>₹{onlineIn.toFixed(2)}</strong>
                    </div>
                    {returnAmount > 0 && (
                      <>
                        <div className="flex justify-between text-emerald-700 font-extrabold pt-1.5 border-t">
                          <span>Return to Customer (Cash)</span>
                          <span>₹{returnAmount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                          <span>Net Cash Kept</span>
                          <span>₹{netCash.toFixed(2)}</span>
                        </div>
                      </>
                    )}
                    {balanceDue > 0 && (
                      <div className="flex justify-between text-red-600 font-extrabold pt-1.5 border-t">
                        <span>Balance Due</span>
                        <span>₹{balanceDue.toFixed(2)}</span>
                      </div>
                    )}
                      {returnAmount === 0 && balanceDue === 0 && totalReceived > 0 && (
                      <div className="flex justify-between text-emerald-600 font-extrabold pt-1.5 border-t">
                        <span>Status</span>
                        <span>PAID</span>
                      </div>
                    )}
                  </div>
                </>
              )}

            </div>

            {/* FOOTER ACTIONS */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 shrink-0">
              <div className="grid grid-cols-2 gap-2">

                <button
                  onClick={() =>
                    setSettlementModal({
                      show: false,
                      table: null,
                    })
                  }
                  disabled={
                    processing
                  }
                  className="py-2.5 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-extrabold cursor-pointer transition"
                >
                  Cancel
                </button>

                <button
                  onClick={
                    handleFinalSettlement
                  }
                  disabled={
                    processing ||
                    settlementLoading ||
                    settlementItems.length ===
                      0
                  }
                  className={`py-2.5 rounded-xl text-white text-xs font-extrabold cursor-pointer transition ${
                    processing ||
                    settlementLoading ||
                    settlementItems.length ===
                      0
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700 shadow-sm"
                  }`}
                >
                  {processing
                    ? "Settling..."
                    : "Complete Settlement"}
                </button>

              </div>
            </div>

          </div>

        </div>
      );
    };

  /* ============================================================
     PROCESSING OVERLAY
  ============================================================ */

  const renderProcessing =
    () => {
      if (!processing) {
        return null;
      }

      return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center">

          <div className="bg-white rounded-2xl shadow-2xl p-6 text-center">

            <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mx-auto" />

            <h3 className="text-sm font-extrabold text-gray-900 mt-4">
              Processing...
            </h3>

            <p className="text-xs text-gray-500 mt-1">
              Please wait.
            </p>

          </div>

        </div>
      );
    };

  /* ============================================================
     MAIN RENDER
  ============================================================ */

  return (
    <Layout>

      <div className="min-h-[calc(100vh-64px)] bg-gray-100 text-gray-900 p-3 md:p-5">

        {/* HEADER NAVIGATION WITH MANAGE TABLES BUTTON */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-3 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                navigate("/orders", { state: {} });
              }}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                !selectedTable && (!location.state || !location.state.autoSelectTable)
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              Tables Dashboard
            </button>
            {selectedTable && (
              <span className="px-3 py-1.5 bg-blue-50 text-blue-800 border border-blue-200 rounded-xl text-xs font-bold">
                Active: {selectedTable.name} ({selectedService?.name || selectedTable.service_type_name || ""})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* 🔔 ONLINE ORDERS BUTTON WITH COUNT / NOTIFICATION */}
            <button
              onClick={() =>
                navigate(ONLINE_ORDERS_ROUTE, {
                  state: { kotFilter: "online" },
                })
              }
              className="relative px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="Online Orders"
            >
              <FaBell
                className={`text-sm ${
                  onlineOrdersCount > 0 ? "animate-pulse" : ""
                }`}
              />
              Online Orders
              {onlineOrdersCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-md animate-pulse">
                  {onlineOrdersCount > 99 ? "99+" : onlineOrdersCount}
                </span>
              )}
            </button>

            <button
              onClick={() => navigate("/tables")}
              className="px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-900 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="Manage Tables"
            >
              <MdSettings className="text-sm" />
              Manage Tables
            </button>
          </div>
        </div>

        {renewalInfo.state === "blocked"
          ? null
          : selectedTable
            ? renderOrderScreen()
            : renderServiceAndTables()}

      </div>

      {renderMobileKot()}

      {renderTableActionModal()}

      {renderPrintActionModal()}

      {renderSettlementModal()}

            {renderProcessing()}

      {renewalInfo.state === "grace" && showGraceNotice && (
        <RenewalNotice
          info={renewalInfo}
          company={companyDetails}
          closeLabel="OK, Continue"
           onClose={() => setShowGraceNotice(false)}
        />
      )}

      

    </Layout>
  );
}

Orders.defaultProps = {};

export default Orders;
