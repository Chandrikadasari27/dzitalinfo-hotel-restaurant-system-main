import Layout from "../components/Layout";
import { API_BASE } from "../api/config";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import Select from "react-select";
import { FaSms } from "react-icons/fa";

function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, branch, clientCode } = useAuth();
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [kotItems, setKotItems] = useState([]);
  const [loadingKot, setLoadingKot] = useState(false);
  const [branchDetails, setBranchDetails] = useState(null);
  const [companyDetails, setCompanyDetails] = useState(null);
  const [paymentModes, setPaymentModes] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [selectedAccountDetails, setSelectedAccountDetails] = useState(null);
  const [couponApplied, setCouponApplied] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [modalVisible, setModalVisible] = useState(false);

  // ✅ NEW: service types + helpers
  const [serviceTypes, setServiceTypes] = useState([]);
  const norm = (v) => String(v || "").trim().toLowerCase();
  const discountKey = (t) =>
    t ? `${t.table_name || t.name}|${norm(t.service_type_name)}` : "";

  // SMS Option state: default to false (unchecked)
  const [sendSmsOption, setSendSmsOption] = useState(false);
  const [smsModal, setSmsModal] = useState({
    show: false,
    loading: false,
    responseObj: null,
  });

  const [billing, setBilling] = useState({
    name: "",
    mobile: "",
    gstin: "",
    address: "",
    discount: 0,
    couponCode: "",
    couponDiscount: 0,
    additionalCharge: 0,
    paymentMode: "Cash",
    cash: 0,
    online_cash: 0,
    bill_reference: "",
  });

  const customSelectStyles = {
    control: (provided) => ({
      ...provided,
      backgroundColor: "#ffffff",
      borderColor: "#cbd5e1",
      minHeight: "42px",
      boxShadow: "none",
      "&:hover": { borderColor: "#94a3b8" }
    }),
    singleValue: (provided) => ({
      ...provided,
      color: "#0f172a",
    }),
    input: (provided) => ({
      ...provided,
      color: "#0f172a",
    }),
    placeholder: (provided) => ({
      ...provided,
      color: "#64748b",
    }),
    menu: (provided) => ({
      ...provided,
      backgroundColor: "#ffffff",
      zIndex: 9999,
      boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
    }),
    option: (provided, state) => ({
      ...provided,
      backgroundColor: state.isFocused ? "#eff6ff" : "#ffffff",
      color: "#0f172a",
    }),
  };

  const [chargeType, setChargeType] = useState("1"); // 1=Percentage, 0=Amount
  const [flatChargeAmount, setFlatChargeAmount] = useState(0);
  const [cashEdited, setCashEdited] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [discountApproved, setDiscountApproved] = useState(false);
  const [discountStatus, setDiscountStatus] = useState("");
  const [discountId, setDiscountId] = useState(null);
  const discountSubmitting = useRef(false);
  const tableDiscountCache = useRef({});
  const triggerPreBillRef = useRef(false);
  
  
  // Automatic Pre-Bill: wait until branch + company details are loaded
useEffect(() => {
  console.log("prebill check", {
    flag: triggerPreBillRef.current,
    table: !!selectedTable,
    kot: kotItems.length,
    branch: !!branchDetails,
    company: !!companyDetails,
    processing,
  });

  if (!triggerPreBillRef.current) return;
  if (
    !selectedTable ||
    kotItems.length === 0 ||
    !branchDetails ||
    !companyDetails ||
    processing
  )
    return;

  const timer = setTimeout(() => {
    triggerPreBillRef.current = false; // print once only
    handlePrintBill(true);
  }, 300);

  return () => clearTimeout(timer);
}, [selectedTable, kotItems, branchDetails, companyDetails, processing]);


  useEffect(() => {
    if (location.state?.table) {
      if (location.state.triggerPreBill) triggerPreBillRef.current = true;
      const table = location.state.table;
      setSelectedTable(table);
      // ✅ CHANGED: pass service type
      fetchKotDetails(table.table_name, table.service_type_name);
      if (table.table_id || table.id) {
        fetchAdditionalCharge(table.table_id || table.id, table.table_name, table.service_type_name);
      }
      // ✅ CHANGED: pass whole table object
      restoreDiscountFromCache(table);
      
    }
  }, [location.state]);

  useEffect(() => {
    if (
  selectedTable &&
  String(selectedTable.service_type_name || "").replace(/\s+/g, "").toLowerCase() === "takeaway" &&
      kotItems.length > 0 &&
      branchDetails &&
      companyDetails &&
      !processing
    ) {
      const timer = setTimeout(() => {
        handlePrintBill(false);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [selectedTable, kotItems, branchDetails, companyDetails]);

 

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d) && d.length > 0) setBranchDetails(d[0]);
      })
      .catch(console.error);
  }, [branch]);

  // ✅ NEW: load service types (same endpoint as Orders page)
  useEffect(() => {
    if (!clientCode) return;
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=service_types&transac=service_types&client_code=${encodeURIComponent(clientCode)}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setServiceTypes(d);
      })
      .catch(console.error);
  }, [clientCode]);

  // ✅ CHANGED: load occupied tables + attach service_type_name
  useEffect(() => {
    if (!branch) return;
    const loadTables = async () => {
      try {
        const [occRes, allRes] = await Promise.all([
          fetch(
            `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get_table_kot&condition=branch&branch=${branch}`,
          ),
          fetch(
            `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get&condition=get_status_active_tables&branch=${branch}`,
          ),
        ]);
        const occ = await occRes.json();
        const all = await allRes.json();

        const svcById = {};
        if (Array.isArray(all)) {
          all.forEach((t) => {
            svcById[String(t.table_id ?? t.id)] = t.service_type_name || "";
          });
        }

        if (occ?.status === "success") {
          setTables(
            (occ.data || []).map((t) => ({
              ...t,
              service_type_name:
                t.service_type_name || svcById[String(t.table_id ?? t.id)] || "",
            })),
          );
        }
      } catch (e) {
        console.error(e);
      }
    };
    loadTables();
  }, [branch]);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.status === "ok" && d.data?.length > 0)
          setCompanyDetails(d.data[0]);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payment_modes&condition=status`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setPaymentModes(d);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=accounts&transac=get&condition=status`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) setAccounts(d);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (modalVisible) {
      const t = setTimeout(() => setModalVisible(false), 2500);
      return () => clearTimeout(t);
    }
  }, [modalVisible]);

  // ✅ CHANGED: filters KOT items by service type
  const fetchKotDetails = async (tableName, serviceTypeName = "") => {
    setLoadingKot(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(tableName)}&condition=branch&branch=${branch}`,
      );
      const data = await res.json();
      let list = data?.status === "success" ? data.data : [];
      if (serviceTypeName) {
        const filtered = list.filter(
          (i) => !i.service_type_name || norm(i.service_type_name) === norm(serviceTypeName),
        );
        list = filtered.length > 0 ? filtered : list;
      }
      setKotItems(list);
    } catch (e) {
      console.error(e);
      setKotItems([]);
    }
    setLoadingKot(false);
  };

  // ✅ CHANGED: matches by id first, then by name + service type
  const fetchAdditionalCharge = async (tableId, tableName = "", serviceTypeName = "") => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&branch=${branch}&table=tables`,
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        const sel =
          data.find((t) => tableId && String(t.table_id || t.id) === String(tableId)) ||
          data.find(
            (t) =>
              norm(t.table_name || t.name) === norm(tableName) &&
              (!serviceTypeName || norm(t.service_type_name) === norm(serviceTypeName)),
          );
        if (sel) {
          const ct = String(sel.charge_type ?? "1");
          setChargeType(ct);
          if (ct === "0") {
            setFlatChargeAmount(Number(sel.additional_charge_amount || 0));
            setBilling((p) => ({ ...p, additionalCharge: 0 }));
          } else {
            setFlatChargeAmount(0);
            setBilling((p) => ({
              ...p,
              additionalCharge: Number(sel.additional_charge_per || 0),
            }));
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchActiveDiscount = async (tableName) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_approvals&branch=${branch}`,
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        const match = data.find(
          (r) =>
            r.table_name === tableName &&
            (r.approval_status === "Pending" ||
              r.approval_status === "Approved") &&
            r.approval_status !== "Used",
        );
        if (match) {
          setDiscountId(match.id);
          setDiscountInput(String(match.discount_percent));
          setDiscountStatus(match.approval_status);
          if (match.approval_status === "Approved") {
            setDiscountApproved(true);
            setBilling((p) => ({
              ...p,
              discount: Number(match.discount_percent),
            }));
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  // ✅ CHANGED: cache keyed by table + service type
  const saveDiscountToCache = (table) => {
    const key = discountKey(table);
    if (!key) return;
    tableDiscountCache.current[key] = {
      discountInput,
      discountApproved,
      discountStatus,
      discountId,
    };
  };

  // ✅ CHANGED: cache keyed by table + service type
  const restoreDiscountFromCache = (table) => {
    const cached = tableDiscountCache.current[discountKey(table)];
    if (
      cached &&
      (cached.discountStatus === "Pending" ||
        cached.discountStatus === "Approved") &&
      cached.discountStatus !== "Used"
    ) {
      setDiscountInput(cached.discountInput);
      setDiscountApproved(cached.discountApproved);
      setDiscountStatus(cached.discountStatus);
      setDiscountId(cached.discountId);
      if (cached.discountApproved) {
        setBilling((p) => ({ ...p, discount: Number(cached.discountInput) }));
      }
    } else {
      fetchActiveDiscount(table.table_name || table.name);
    }
  };

  // ✅ CHANGED: passes service type + whole table to helpers
  const handleSelectTable = (table) => {
    if (selectedTable) saveDiscountToCache(selectedTable);
    setDiscountInput("");
    setDiscountApproved(false);
    setDiscountStatus("");
    setDiscountId(null);
    setBilling((p) => ({ ...p, discount: 0, additionalCharge: 0, name: "", mobile: "" }));
    setChargeType("1");
    setFlatChargeAmount(0);
    setCashEdited(false);
    setSelectedTable(table);
    fetchKotDetails(table.table_name || table.name, table.service_type_name);
    fetchAdditionalCharge(
      table.table_id || table.id,
      table.table_name || table.name,
      table.service_type_name,
    );
    restoreDiscountFromCache(table);
  };

  const handleChange = (e) =>
    setBilling({ ...billing, [e.target.name]: e.target.value });

  const handleApplyCoupon = () => {
    if (billing.couponCode.toLowerCase() === "welcome100") {
      setBilling({ ...billing, couponDiscount: 100 });
      setModalMessage("🎉 Coupon applied: ₹100 off");
      setCouponApplied(true);
    } else {
      setBilling({ ...billing, couponDiscount: 0 });
      setModalMessage("❌ Invalid coupon");
      setCouponApplied(false);
    }
    setModalVisible(true);
  };

  const handleDiscountChange = (val) => {
    setDiscountInput(val);
    if (discountApproved) {
      setDiscountApproved(false);
      setDiscountStatus("");
      setDiscountId(null);
      setBilling((p) => ({ ...p, discount: 0 }));
    }
  };

  const handleDiscountApplyClick = async () => {
    if (!discountInput || Number(discountInput) === 0) return;
    if (!selectedTable) return;
    if (discountSubmitting.current) return;
    discountSubmitting.current = true;
    const discAmt = (subtotal * Number(discountInput)) / 100;
    const netPay = subtotal - discAmt;
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=discount_insert`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            table: selectedTable.table_name,
            service_type_name: selectedTable.service_type_name || "",
            subtotal: subtotal.toFixed(2),
            discount_percent: Number(discountInput),
            discount_amount: discAmt.toFixed(2),
            net_pay: netPay.toFixed(2),
            approval: "Pending",
            updated_by: username,
            branch: branch,
          }),
        },
      );
      const data = await res.json();
      if (data?.id) {
        setDiscountId(data.id);
        setDiscountStatus("Pending");
      }
    } catch (e) {
      console.error("Discount save failed", e);
    }
    discountSubmitting.current = false;
  };

  const pollDiscountStatus = async () => {
    if (!discountId) return;
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_pin&id=${discountId}`,
      );
      const data = await res.json();
      if (data?.approval_status === "Approved") {
        setDiscountStatus("Approved");
        setDiscountApproved(true);
        setBilling((p) => ({ ...p, discount: Number(discountInput) }));
        setModalMessage("✅ Discount approved by admin!");
        setModalVisible(true);
      } else if (data?.approval_status === "Rejected") {
        setDiscountStatus("Rejected");
        setDiscountInput("");
        setDiscountId(null);
        setModalMessage("❌ Discount rejected by admin.");
        setModalVisible(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (discountStatus !== "Pending" || !discountId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_pin&id=${discountId}`,
        );
        const data = await res.json();
        if (data?.approval_status === "Approved") {
          setDiscountStatus("Approved");
          setDiscountApproved(true);
          setBilling((p) => ({ ...p, discount: Number(discountInput) }));
          setModalMessage("✅ Discount approved by admin!");
          setModalVisible(true);
        } else if (data?.approval_status === "Rejected") {
          setDiscountStatus("Rejected");
          setDiscountInput("");
          setDiscountId(null);
          setModalMessage("❌ Discount rejected by admin.");
          setModalVisible(true);
        }
      } catch (e) {
        console.error(e);
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [discountStatus, discountId]);

  const cancelDiscount = () => {
    setDiscountInput("");
    setDiscountApproved(false);
    setDiscountStatus("");
    setDiscountId(null);
    setBilling((p) => ({ ...p, discount: 0 }));
  };

  /* ── Group & Calculate Kot Items for Order Summary ── */
  const gstEnabled = branchDetails?.gst_bill === "Yes";
  const itemPriceField = gstEnabled ? "item_taxable_price" : "item_price";

    // Auto-fill customer name/mobile from the self-order KOT
  useEffect(() => {
    const so = kotItems.find(
      (i) => String(i.is_self_order) === "1" && (i.customer_name || i.mobile)
    );
    if (!so) return;
    setBilling((p) => ({
      ...p,
      name: p.name || so.customer_name || "",
      mobile: p.mobile || so.mobile || "",
    }));
  }, [kotItems]);

  const groupedKotItems = useMemo(() => {
    const map = {};
    kotItems.forEach((item) => {
      const name = (item.item_name || "").trim();
      const price = Number(item[itemPriceField] || 0);
      const qty = Number(item.item_qty || 0);

      if (!map[name]) {
        map[name] = {
          ...item,
          item_name: name,
          item_qty: qty,
          total_amount: qty * price,
        };
      } else {
        map[name].item_qty += qty;
        map[name].total_amount += qty * price;
      }
    });
    return Object.values(map);
  }, [kotItems, itemPriceField]);

  const taxable_value = gstEnabled
    ? groupedKotItems.reduce((s, i) => s + Number(i.total_taxable_value || (i.item_qty * Number(i.item_taxable_price || 0)) || 0), 0)
    : 0;
  const tax_value = gstEnabled
    ? groupedKotItems.reduce((s, i) => s + Number(i.total_tax_value || (i.item_qty * Number(i.item_tax_value || 0)) || 0), 0)
    : 0;

  const subtotal = gstEnabled 
    ? taxable_value + tax_value 
    : groupedKotItems.reduce((s, i) => s + Number(i.total_amount || 0), 0);

  const discountAmount = (subtotal * Number(billing.discount || 0)) / 100;

  const billWithKotEnabled =
    branchDetails?.bill_with_kot === undefined ||
    branchDetails?.bill_with_kot === null ||
    String(branchDetails?.bill_with_kot) === "1";

  const additionalChargeAmount = !billWithKotEnabled
    ? 0
    : String(chargeType) === "0"
      ? Number(flatChargeAmount || 0)
      : (subtotal * Number(billing.additionalCharge || 0)) / 100;

  const grandTotalRaw =
    subtotal - discountAmount - Number(billing.couponDiscount || 0) + additionalChargeAmount;
  

      const effectiveChargePercent =
    subtotal > 0 ? (additionalChargeAmount / subtotal) * 100 : 0;

  const pctDisplay =
    String(chargeType) === "1"
      ? billing.additionalCharge || ""
      : effectiveChargePercent
        ? Number(effectiveChargePercent.toFixed(2))
        : "";

  const amtDisplay =
    String(chargeType) === "0"
      ? flatChargeAmount || ""
      : additionalChargeAmount
        ? Number(additionalChargeAmount.toFixed(2))
        : "";

  const onChargePercentChange = (v) => {
    setChargeType("1");
    setFlatChargeAmount(0);
    setBilling((p) => ({ ...p, additionalCharge: v }));
  };

  const onChargeAmountChange = (v) => {
    setChargeType("0");
    setBilling((p) => ({ ...p, additionalCharge: 0 }));
    setFlatChargeAmount(v);
  };


  const roundOff = Math.round(grandTotalRaw) - grandTotalRaw;
  const grandTotal = Math.round(grandTotalRaw);
  const totalItems = groupedKotItems.reduce((s, i) => s + Number(i.item_qty || 0), 0);
  const formatMoney = (v) => Number(v || 0).toFixed(2);

  // ── Received / Return amount ──
  const cashIn = Number(billing.cash || 0);
  const onlineIn = Number(billing.online_cash || 0);
  const totalReceived = cashIn + onlineIn;
  const returnAmount = Math.max(0, totalReceived - grandTotal);
  const balanceDue = Math.max(0, grandTotal - totalReceived);
  const netCash = cashIn - returnAmount; // cash actually kept

  // Prefill Cash = Grand Total (minus online) until the cashier edits it
  useEffect(() => {
    if (!selectedTable || cashEdited) return;
    const rem = Math.max(0, grandTotal - Number(billing.online_cash || 0));
    setBilling((p) => ({ ...p, cash: rem > 0 ? rem.toFixed(2) : "" }));
  }, [selectedTable, cashEdited, grandTotal, billing.online_cash]);

  const now = new Date();
  const yyyy = now.getFullYear(),
    mm = String(now.getMonth() + 1).padStart(2, "0"),
    dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0"),
    min = String(now.getMinutes()).padStart(2, "0"),
    ss = String(now.getSeconds()).padStart(2, "0");
  const ms = String(now.getMilliseconds()).padStart(3, "0"),
    rand = Math.floor(1000 + Math.random() * 9000);
  const transaction_number = `${yyyy}${mm}${dd}${hh}${min}${ss}${ms}${rand}`;

  // ✅ NEW: group tables by service type for the picker
  const showGrouped = branchDetails?.service_type_show === "1" && serviceTypes.length > 0;

  const tablesByService = useMemo(() => {
    if (!showGrouped) return [];
    const groups = serviceTypes
      .map((s) => ({
        name: s.name,
        tables: tables.filter((t) => norm(t.service_type_name) === norm(s.name)),
      }))
      .filter((g) => g.tables.length > 0);

    // tables whose service type didn't match any known type
    const known = new Set(serviceTypes.map((s) => norm(s.name)));
    const others = tables.filter((t) => !known.has(norm(t.service_type_name)));
    if (others.length) groups.push({ name: "Other", tables: others });
    return groups;
  }, [showGrouped, serviceTypes, tables]);

  // Trigger SMS sending if option is enabled
  const triggerSmsIfNeeded = async (mobileNum, custName, txnNo) => {
    if (!sendSmsOption || !mobileNum) return;
    const activeClientCode = clientCode || localStorage.getItem("clientCode") || "";
    const compName = companyDetails?.company_name || "Restaurant";
    const compMobile = companyDetails?.mobile_number || branchDetails?.mobile || "8019726260";

    setSmsModal({ show: true, loading: true, responseObj: null });

    try {
      const smsUrl = `https://dzitalinfo-products.com/whatsapp-sms-api/send-sms?customer_mobile=${encodeURIComponent(
        mobileNum
      )}&customer_name=${encodeURIComponent(
        custName || "Customer"
      )}&transaction_number=${encodeURIComponent(
        txnNo
      )}&msg_from=restaurant&client_code=${encodeURIComponent(
        activeClientCode
      )}&company_name=${encodeURIComponent(
        compName
      )}&company_mobile=${encodeURIComponent(
        compMobile
      )}&action=send_invoice`;

      const res = await fetch(smsUrl);
      const jsonRes = await res.json();

      setSmsModal({
        show: true,
        loading: false,
        responseObj: jsonRes,
      });
    } catch (err) {
      console.error("SMS API Error:", err);
      setSmsModal({
        show: true,
        loading: false,
        responseObj: { status: "error", message: "Network error or failed to send SMS." },
      });
    }
  };

const roomNumber = useMemo(() => {
    const fromTable =
      selectedTable?.room ??
      selectedTable?.room_no ??
      selectedTable?.room_number ??
      "";
    if (String(fromTable).trim() !== "") return String(fromTable).trim();

    const fromKot = kotItems.find(
      (i) => String(i.room ?? i.room_no ?? "").trim() !== ""
    );
    return fromKot ? String(fromKot.room ?? fromKot.room_no).trim() : "";
  }, [selectedTable, kotItems]);

  /* ── submitBilling ── */
  const submitBilling = async () => {
    if (!selectedTable) return false;

    if (returnAmount > cashIn) {
      alert("Return amount must be given from cash. Online amount is more than the bill.");
      return false;
    }
    if (totalReceived > 0 && totalReceived < grandTotal) {
      const ok = window.confirm(
        `Received ₹${totalReceived.toFixed(2)} is less than bill ₹${grandTotal.toFixed(2)}. Continue?`
      );
      if (!ok) return false;
    }
    // ✅ CHANGED: prefer the selected table's service type
    const serviceTypeName =
      selectedTable.service_type_name ||
      (kotItems.length > 0 ? kotItems[0].service_type_name : "");

    const payload = {
      transaction_number,
      customer_id: selectedAccount || "",
      table_id: selectedTable.table_id || selectedTable.id,
      table_name: selectedTable.table_name || selectedTable.name,
      customer_name: billing.name,
      service_type_name: serviceTypeName,
      customer_mobile: billing.mobile,
      customer_gstin: billing.gstin,
      bill_reference: billing.bill_reference,
      discount: Number(billing.discount).toFixed(2),
      coupon_code: billing.couponCode,
      coupon_discount: Number(billing.couponDiscount).toFixed(2),
      additional_charge: Number(effectiveChargePercent).toFixed(2),
      additional_charge_amount: Number(additionalChargeAmount).toFixed(2),
      payment_mode: billing.paymentMode,
      cash: Number(netCash).toFixed(2),            // cash kept after returning change
      online_cash: Number(onlineIn).toFixed(2),
      cash_received: Number(cashIn).toFixed(2),
      return_amount: Number(returnAmount).toFixed(2),
      round_off: Number(roundOff).toFixed(2),
      subtotal: formatMoney(subtotal),
      discount_amount: formatMoney(discountAmount),
      grand_total: formatMoney(grandTotal),
      total_items: totalItems,
      gst_bill: gstEnabled ? "Yes" : "No",
      date: new Date().toISOString(),
      kot_items: kotItems.map((item) => ({
        item_name: item.item_name,
        item_qty: item.item_qty,
        group_name: item.group_name,
        item_price: Number(item[itemPriceField]).toFixed(2),
        total: (item.item_qty * item[itemPriceField]).toFixed(2),
        day_srno: item.day_srno || item.kot_day_srno || "",
        order_ref: item.order_ref || "",
      })),
    };

    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=billing_submit&username=${username}&branch=${branch}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      console.log("Billing submitted:", data);

      if (data?.status === "success" || data?.status === "ok" || data?.status === "inserted") {
        if (selectedTable) {
          // ✅ CHANGED: key includes service type
          delete tableDiscountCache.current[discountKey(selectedTable)];
        }

        try {
          const discRes = await fetch(
            `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_disc_approvals&branch=${branch}`,
          );
          const discData = await discRes.json();
          if (Array.isArray(discData)) {
            const openRecords = discData.filter(
              (r) =>
                r.table_name === selectedTable.table_name &&
                (r.approval_status === "Pending" ||
                 r.approval_status === "Approved"),
            );
            for (const rec of openRecords) {
              await fetch(
                `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=discount_update`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: rec.id,
                    approval: "Rejected",
                    updated_by: username,
                  }),
                },
              );
            }
          }
        } catch (e) {
          console.error("Failed to close discount records after billing", e);
        }

        triggerSmsIfNeeded(billing.mobile, billing.name, transaction_number);

        return true;
      } else {
        alert("Server error during billing submission: " + (data?.message || "Unknown error"));
        return false;
      }
    } catch (e) {
      console.error("Network or API error during billing submission:", e);
      alert("Network error! Could not save bill to database. Please check your connection.");
      return false;
    }
  };

  /* ── Take Away + Bill-with-KOT: extra KOT copy printed before the total bill ── */
  const normText = (v) => String(v || "").replace(/\s+/g, "").toLowerCase();

  const shouldPrintExtraKot = () => {
  const isTakeAway = normText(selectedTable?.service_type_name) === "takeaway";

    const billWithKotOn = ["1", "yes", "true"].includes(
      String(branchDetails?.bill_with_kot ?? "").trim().toLowerCase()
    );

    return isTakeAway && billWithKotOn && kotItems.length > 0;
  };

  const getKotTokens = () =>
    Array.from(
      new Set(
        kotItems
          .map((i) => String(i.day_srno || i.kot_day_srno || "").trim())
          .filter((s) => s !== "" && s !== "0" && s !== "—")
      )
    );

  const escHtml = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  // HTML KOT slip (printed as its own job, before the bill)
  const buildExtraKotBlock = () => {
    const tokens = getKotTokens().join(", ") || "—";
    const tableName = selectedTable?.table_name || selectedTable?.name || "";
    const svc = kotItems[0]?.service_type_name || selectedTable?.service_type_name || "Take Away";
    const dateTimeStr = `${dd}/${mm}/${yyyy} ${now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    return `
      <div style="color:#000;">
        <div style="text-align:center; font-size:26px; font-weight:bold;">KOT</div>
        <div style="text-align:center; font-size:22px; font-weight:bold; margin-top:4px;">
          ${escHtml(tableName)} (${escHtml(svc)})
        </div>
        <div style="text-align:center; font-size:20px; font-weight:bold; margin-top:4px;">
          Token: ${escHtml(tokens)}
        </div>
        <div style="text-align:center; font-size:16px; margin:6px 0 10px;">${escHtml(dateTimeStr)}</div>
        <div style="border-top:2px solid #000; padding-top:6px;">
          ${kotItems
            .map(
              (i) => `
            <div style="font-size:22px; font-weight:bold; margin-bottom:6px;">
              ${Number(i.item_qty || 1)} x ${escHtml(i.item_name)}
              ${i.remark_prod ? `<br><small style="font-size:14px;">Remark: ${escHtml(i.remark_prod)}</small>` : ""}
            </div>`
            )
            .join("")}
        </div>
        <p style="text-align:center; font-size:16px;">Thank you! Serve promptly.</p>
      </div>`;
  };

  // Plain-text KOT slip (for the Bluetooth / RawBT print)
  const buildExtraKotText = () => {
    const sep = "--------------------------------\n";
    const tokens = getKotTokens().join(", ") || "—";
    const tableName = selectedTable?.table_name || selectedTable?.name || "";
    const svc = kotItems[0]?.service_type_name || selectedTable?.service_type_name || "Take Away";

    let t = `              KOT\n`;
    t += sep;
    t += `TOKEN: [ ${tokens} ]\n`;
    t += `TABLE: ${tableName} (${svc})\n`;
    t += `DATE:  ${dd}/${mm}/${yyyy} ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}\n`;
    t += sep;
    t += `QTY   ITEM NAME          REMARK\n`;
    t += sep;
    kotItems.forEach((i) => {
      const qtyStr = String(i.item_qty || 1).padEnd(5, " ");
      const nameStr = String(i.item_name || "").padEnd(18, " ");
      const remarkStr = i.remark_prod ? `(${i.remark_prod})` : "";
      t += `${qtyStr} ${nameStr} ${remarkStr}\n`;
    });
    t += sep;
    t += "    Thank you! Serve promptly.    \n\n\n";
    return t;
  };

  // 🔵 Bluetooth Bill Print Handler via RawBT App Integration
  const handleBluetoothPrint = async (prePrint = false) => {
    if (processing) return;
    setProcessing(true);

    if (!prePrint) {
      const isSuccess = await submitBilling();
      if (!isSuccess) {
        setProcessing(false);
        return;
      }
    }

    if (!selectedTable) {
      setProcessing(false);
      return;
    }

    try {
      const lineSeparator = "--------------------------------\n";
      let printText = `       ${branchDetails?.name || "RESTAURANT"}       \n`;
      if (branchDetails?.address) printText += `     ${branchDetails.address}\n`;
      printText += lineSeparator;
      if (prePrint) printText += `         *** PRE-BILL ***       \n`;
      printText += `ORDER: ${transaction_number}\n`;
      printText += `TABLE: ${selectedTable?.table_name || selectedTable?.name}${selectedTable?.service_type_name ? ` (${selectedTable.service_type_name})` : ""}\n`;
      if (roomNumber) printText += `ROOM:  ${roomNumber}\n`;
      printText += `DATE:  ${dd}/${mm}/${yyyy} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n`;
      if (billing.name) printText += `NAME:  ${billing.name}\n`;
      if (billing.mobile) printText += `MOBILE: ${billing.mobile}\n`;
      printText += lineSeparator;
      printText += `ITEM             QTY    TOTAL   \n`;
      printText += lineSeparator;

      groupedKotItems.forEach((i) => {
        const nameStr = String(i.item_name || "").padEnd(16, " ");
        const qtyStr = String(i.item_qty || 1).padEnd(6, " ");
        const totStr = `₹${(i.item_qty * Number(i[itemPriceField] || 0)).toFixed(2)}`;
        printText += `${nameStr}${qtyStr}${totStr}\n`;
      });

      printText += lineSeparator;
      if (gstEnabled) {
        printText += `Taxable: ₹${formatMoney(taxable_value)}\n`;
        printText += `Tax (CGST+SGST): ₹${formatMoney(tax_value)}\n`;
      }
      printText += `Subtotal: ₹${formatMoney(subtotal)}\n`;
      if (billing.discount > 0) printText += `Discount: -₹${formatMoney(discountAmount)}\n`;
      if (billing.couponDiscount > 0) printText += `Coupon: -₹${formatMoney(billing.couponDiscount)}\n`;
      if (additionalChargeAmount > 0) printText += `Add. Charge${String(chargeType) === "0" ? "" : ` (${billing.additionalCharge}%)`}: +₹${formatMoney(additionalChargeAmount)}\n`;
      printText += `GRAND TOTAL: ₹${formatMoney(grandTotal)}\n`;
      if (!prePrint && totalReceived > 0) printText += `Received: ₹${formatMoney(totalReceived)}\n`;
      if (!prePrint && returnAmount > 0) printText += `Return: ₹${formatMoney(returnAmount)}\n`;
      printText += lineSeparator;
      if (!prePrint) {
        printText += `Payment Mode: ${billing.paymentMode}\n`;
        if (billing.paymentMode !== "Cash" && billing.bill_reference) {
          printText += `Online Ref: ${billing.bill_reference}\n`;
        }
      }
      printText += ` ${prePrint ? '*** ESTIMATE ONLY ***' : '✅ Thank you for dining with us!'} \n\n\n`;

      if (!prePrint && shouldPrintExtraKot()) {
        printText = buildExtraKotText() + "\n" + printText; // KOT first, then bill, in ONE rawbt call
      }

      const rawBtUrl = `rawbt:?text=${encodeURIComponent(printText)}`;
      window.location.href = rawBtUrl;

      setTimeout(() => {
        setProcessing(false);
        if (prePrint || !sendSmsOption) {
          navigate("/orders");
        }
      }, 2000);

    } catch (error) {
      console.error("Bluetooth Bill Print Error:", error);
      alert("Failed to trigger Bluetooth RawBT print.");
      setProcessing(false);
    }
  };

  // Prints one document and resolves after the print dialog has been handled,
  // so two documents (KOT, then bill) can be printed one after the other.
  const printViaIframe = (htmlContent) =>
    new Promise((resolve) => {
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

      iframe.onload = () => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } catch (e) {
          console.error("Iframe print error:", e);
        }
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe);
        }, 1000);
        setTimeout(resolve, 300);
      };
    });



  /* ── handlePrintBill ── */
  const handlePrintBill = async (prePrint = false) => {
    if (processing) return;
    setProcessing(true);
    
    if (!prePrint) {
      const isSuccess = await submitBilling();
      if (!isSuccess) {
        setProcessing(false);
        return;
      }
    }
    
    if (!selectedTable) {
      setProcessing(false);
      return;
    }

    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const printExtraKot = !prePrint && shouldPrintExtraKot();

    const printContent = `
    <html>
    <head>
      <style>
        body { font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 5px; color: #000; font-weight: bold; font-size: 18px; }
        .center { text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; font-weight: bold; font-size: 18px; }
        th { border-bottom: 2px solid #000; padding: 5px 0; text-align: left; }
        td { padding: 4px 0; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .totals { border-top: 2px solid #000; margin-top: 10px; padding-top: 5px; font-weight: bold; font-size: 20px; }
        .flex-row { display: flex; justify-content: space-between; margin-bottom: 3px; }
        .footer { margin-top: 15px; text-align: center; font-size: 16px; }
      </style>
    </head>
    <body>
      <div class="center">
               ${
          (String(branchDetails?.show_logo_on_bill) === "1" ||
          branchDetails?.show_logo_on_bill === 1) && branchDetails?.logo_image
            ? `<img src="${API_BASE.replace(/[^/]*$/, "")}uploads/logo/${branchDetails.logo_image}" alt="Logo" style="display:block; margin:0 auto 6px; max-height:50px; max-width:180px; object-fit:contain;" />`
            : ""
        }
        <div style="font-size: 24px; font-weight: bold;">${prePrint ? '*** PRE-BILL ***' : ''}</div>
        <div style="font-size: 22px; margin-top: 4px;">${branchDetails?.name || ""}</div>
        <div>${branchDetails?.address || ""}</div>
        <div>Order: ${transaction_number}</div>
        <div>KOT Tokens: ${Array.from(new Set(kotItems.map((item) => String(item.day_srno || item.kot_day_srno || "").trim()).filter((sr) => sr !== "" && sr !== "0" && sr !== "—"))).join(", ")}</div>
        <div class="totals" style="text-align: left; margin-top: 10px; font-size: 18px;">
<div class="flex-row"><span>Date: ${dd}/${mm}/${yyyy} ${timeStr}</span><span>Table: ${escHtml(selectedTable?.table_name || selectedTable?.name)}${selectedTable?.service_type_name ? ` (${escHtml(selectedTable.service_type_name)})` : ""}${roomNumber ? ` | Room: ${escHtml(roomNumber)}` : ""}</span></div>          ${billing.name ? `<p>Name: ${billing.name}</p>` : ""}
          ${billing.mobile ? `<p>Mobile: ${billing.mobile}</p>` : ""}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Item</th>
            ${!gstEnabled ? '<th class="text-center">Price</th>' : ''}
            <th class="text-center">Qty</th>
            <th class="text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${groupedKotItems.map((i) => `
            <tr>
              <td>${i.item_name}</td>
              ${!gstEnabled ? `<td class="text-center">${formatMoney(i[itemPriceField])}</td>` : ''}
              <td class="text-center">${i.item_qty}</td>
              <td class="text-right">${formatMoney(i.item_qty * i[itemPriceField])}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <div class="totals">
        <div class="flex-row"><span>Total Qty:</span><span>${totalItems}</span></div>
        ${gstEnabled ? `<div class="flex-row"><span>Taxable:</span><span>${formatMoney(taxable_value)}</span></div><div class="flex-row"><span>Tax:</span><span>${formatMoney(tax_value)}</span></div>` : ""}
        <div class="flex-row"><span>Subtotal:</span><span>${formatMoney(subtotal)}</span></div>
        ${billing.discount > 0 ? `<div class="flex-row"><span>Discount:</span><span>-${formatMoney(discountAmount)}</span></div>` : ""}
        ${billing.couponDiscount > 0 ? `<div class="flex-row"><span>Coupon:</span><span>-${formatMoney(billing.couponDiscount)}</span></div>` : ""}
       ${additionalChargeAmount > 0 ? `<div class="flex-row"><span>Additional Charge${String(chargeType) === "0" ? "" : ` (${billing.additionalCharge}%)`}:</span><span>+${formatMoney(additionalChargeAmount)}</span></div>` : ""}
       <div class="flex-row" style="font-size: 22px; margin-top: 5px;"><span>Grand Total:</span><span>${formatMoney(grandTotal)}</span></div>
        ${!prePrint && totalReceived > 0 ? `<div class="flex-row"><span>Received:</span><span>${formatMoney(totalReceived)}</span></div>` : ""}
        ${!prePrint && returnAmount > 0 ? `<div class="flex-row"><span>Return:</span><span>${formatMoney(returnAmount)}</span></div>` : ""}
      </div>

      <div class="footer">
        ${!prePrint ? `<p>Payment: ${billing.paymentMode}</p>` : ""}
        ${!prePrint && billing.paymentMode !== "Cash" && billing.bill_reference ? `<p><b>Online Ref No:</b> ${billing.bill_reference}</p>` : ""}
        <p>${companyDetails?.terms_and_conditions || ""}</p>
               ${
          (String(branchDetails?.show_qr_on_bill) === "1" ||
          branchDetails?.show_qr_on_bill === 1) && branchDetails?.qr_image
            ? `<img src="${API_BASE.replace(/[^/]*$/, "")}uploads/qr/${branchDetails.qr_image}" alt="QR Code" style="display:block; margin:8px auto; width:110px; height:110px; object-fit:contain;" />`
            : ""
        }
        <p>${prePrint ? '*** ESTIMATE / PRE-BILL ONLY ***' : '✅ Thank you for dining with us!'}</p>
      </div>

      
    </body>
    </html>`;

    if (printExtraKot) {
      const kotDoc = `
        <html>
        <head>
          <style>
            body { font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 5px; color: #000; font-weight: bold; }
          </style>
        </head>
        <body>${buildExtraKotBlock()}</body>
        </html>`;

      await printViaIframe(kotDoc); // 1) KOT first
    }

         await printViaIframe(printContent); // 2) then the total bill

    setProcessing(false);

    if (prePrint) {
      // After pre-bill, go back to orders page
      navigate("/orders");
    } else if (!sendSmsOption) {
      navigate("/orders");
    }
  };

  const resetAll = () => {
    if (selectedTable) {
      // ✅ CHANGED: key includes service type
      delete tableDiscountCache.current[discountKey(selectedTable)];
    }

    setCashEdited(false);
    setSelectedTable(null);
    setKotItems([]);
    setBilling({
      name: "",
      mobile: "",
      gstin: "",
      address: "",
      discount: 0,
      couponCode: "",
      couponDiscount: 0,
      additionalCharge: 0,
      paymentMode: "Cash",
      cash: 0,
      online_cash: 0,
      bill_reference: "",
    });
    setCouponApplied(false);
    setSelectedAccount("");
    setDiscountInput("");
    setDiscountApproved(false);
    setDiscountStatus("");
    setDiscountId(null);
  };

  return (
    <Layout>
      <div className="min-h-screen bg-gray-100 text-gray-900 p-3 md:p-6">
        <div className="max-w-6xl mx-auto bg-white rounded-2xl shadow-xl p-4 md:p-8 border border-gray-200">
          {!selectedTable ? (
            <>
              <h2 className="text-xl font-bold text-blue-900 mb-4">
                Select a Table
              </h2>

              {/* ✅ CHANGED: tables grouped by service type */}
              {(showGrouped ? tablesByService : [{ name: null, tables }]).map((group) => (
                <div key={group.name || "all"} className="mb-5">
                  {group.name && (
                    <div className="flex items-center justify-between mb-2 border-b border-gray-200 pb-1.5">
                      <h3 className="text-xs font-extrabold text-blue-900 uppercase tracking-wide">
                        {group.name}
                      </h3>
                      <span className="text-[10px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full font-bold">
                        {group.tables.length} Tables
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {group.tables.map((t) => (
                      <button
                        key={`${t.table_id || t.id}-${t.service_type_name}`}
                        onClick={() => handleSelectTable(t)}
                        className="bg-white hover:bg-blue-50 text-gray-900 p-4 rounded-xl border border-gray-200 shadow-sm transition text-left"
                      >
                        <div className="text-sm font-bold text-blue-900">{t.table_name || t.name}</div>
                        {t.service_type_name && (
                          <div className="text-[10px] text-gray-500 font-semibold">{t.service_type_name}</div>
                        )}
                        <div
                          className={`mt-1 text-xs font-semibold ${t.table_booked_status === "0" ? "text-green-600" : "text-red-600"}`}
                        >
                          {t.table_booked_status === "0" ? "Available" : "Occupied"}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-blue-900">
                    Checkout - {selectedTable.table_name || selectedTable.name}
                    {selectedTable.service_type_name ? ` (${selectedTable.service_type_name})` : ""}
                  </h2>
                  <button
                    onClick={resetAll}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-sm font-semibold shadow-xs"
                  >
                    Back to Tables
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Select
                      styles={customSelectStyles}
                      options={accounts.map((acc) => ({
                        value: acc.id,
                        label: `${acc.account_name} (${acc.mobile_number || ""})`,
                      }))}
                      value={
                        accounts
                          .map((acc) => ({
                            value: acc.id,
                            label: `${acc.account_name} (${acc.mobile_number || ""})`,
                          }))
                          .find((opt) => String(opt.value) === String(selectedAccount)) || null
                      }
                      onChange={(selected) => {
                        const accId = selected ? selected.value : "";
                        setSelectedAccount(accId);

                        const acc = accounts.find((a) => String(a.id) === String(accId));

                        if (acc) {
                          setSelectedAccountDetails(acc);
                          setBilling((p) => ({
                            ...p,
                            name: p.name || acc.account_name || "",
                            mobile: p.mobile || acc.mobile_number || "",
                            gstin: p.gstin || acc.gstin || "",
                            address: p.address || "",
                          }));
                        }
                      }}
                      placeholder="Search Account..."
                      isClearable
                    />
                  </div>

                  <input
                    type="text"
                    name="name"
                    value={billing.name}
                    onChange={handleChange}
                    placeholder="Customer Name"
                    className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    name="mobile"
                    value={billing.mobile}
                    onChange={handleChange}
                    placeholder="Mobile Number"
                    className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    name="gstin"
                    value={billing.gstin}
                    onChange={handleChange}
                    placeholder="GSTIN"
                    className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none focus:border-blue-500 col-span-2"
                  />

                  {/* SMS Option Toggle (Default unchecked) */}
                  <div className="col-span-2 flex items-center gap-2 bg-gray-50 border border-gray-300 p-2.5 rounded-lg shadow-xs">
                    <input
                      type="checkbox"
                      id="sendSmsCheckbox"
                      checked={sendSmsOption}
                      onChange={(e) => setSendSmsOption(e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                    />
                    <label htmlFor="sendSmsCheckbox" className="text-xs font-semibold text-gray-800 cursor-pointer flex items-center gap-1.5">
                      <FaSms className="text-amber-600 text-sm" /> Send Invoice SMS to Customer on Checkout
                    </label>
                  </div>

                  <div className="col-span-2">
                    <div className="flex gap-2">
                      <input
                        type="number"
                        placeholder="Discount %"
                        value={discountInput}
                        onChange={(e) => handleDiscountChange(e.target.value)}
                        disabled={
                          discountApproved || discountStatus === "Pending"
                        }
                        className="flex-1 bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none"
                        style={{
                          opacity:
                            discountApproved || discountStatus === "Pending"
                              ? 0.6
                              : 1,
                        }}
                      />
                      {!discountApproved && discountStatus === "" && (
                        <button
                          onClick={handleDiscountApplyClick}
                          disabled={
                            !discountInput || Number(discountInput) === 0
                          }
                          className="bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shadow-sm"
                        >
                          Request Approval
                        </button>
                      )}
                      {discountStatus === "Pending" && (
                        <div className="flex items-center gap-1">
                          <span className="text-yellow-800 text-xs font-bold animate-pulse px-3 py-2 bg-yellow-100 border border-yellow-300 rounded-lg whitespace-nowrap">
                            ⏳ Waiting...
                          </span>
                          <button
                            onClick={pollDiscountStatus}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-xs font-bold shadow-xs"
                          >
                            ↻
                          </button>
                          <button
                            onClick={cancelDiscount}
                            className="bg-red-700 hover:bg-red-800 text-white px-3 py-2 rounded-lg text-xs font-bold shadow-xs"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>

                    {discountApproved && (
                      <div className="mt-2 flex items-center justify-between bg-green-50 border border-green-300 rounded-lg px-3 py-2">
                        <span className="text-xs text-green-800 font-bold">
                          ✅ {discountInput}% discount approved
                        </span>
                        <button
                          onClick={cancelDiscount}
                          className="text-xs text-red-600 hover:text-red-800 font-semibold underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="col-span-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      name="couponCode"
                      value={billing.couponCode}
                      onChange={handleChange}
                      placeholder="Enter Coupon Code"
                      readOnly={couponApplied}
                      className={`flex-1 bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none ${couponApplied ? "opacity-60 cursor-not-allowed" : ""}`}
                    />
                    <button
                      onClick={handleApplyCoupon}
                      disabled={couponApplied}
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm"
                    >
                      Apply
                    </button>
                  </div>

                                   <div className="col-span-2 grid grid-cols-2 gap-2 mt-1">
                    <div>
                      <label className="text-[11px] font-semibold text-gray-600">
                        Additional Charge (%)
                      </label>
                      <input
                        type="number"
                        value={pctDisplay}
                        onChange={(e) => onChargePercentChange(e.target.value)}
                        placeholder="%"
                        className={`w-full bg-gray-50 text-gray-900 border p-2.5 rounded-lg text-sm focus:outline-none ${
                          String(chargeType) === "1" ? "border-blue-500" : "border-gray-300"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-gray-600">
                        Additional Charge (₹)
                      </label>
                      <input
                        type="number"
                        value={amtDisplay}
                        onChange={(e) => onChargeAmountChange(e.target.value)}
                        placeholder="₹"
                        className={`w-full bg-gray-50 text-gray-900 border p-2.5 rounded-lg text-sm focus:outline-none ${
                          String(chargeType) === "0" ? "border-blue-500" : "border-gray-300"
                        }`}
                      />
                    </div>
                  </div>
                  <select
                    name="paymentMode"
                    value={billing.paymentMode}
                    onChange={handleChange}
                    className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none col-span-2"
                  >
                    {paymentModes.length > 0 ? (
                      paymentModes.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name}
                        </option>
                      ))
                    ) : (
                      <option>Loading...</option>
                    )}
                  </select>

                  <input
                    type="number"
                    name="cash"
                    min="0"
                    step="0.01"
                    value={billing.cash || ""}
                    onChange={(e) => {
                      setCashEdited(true);
                      handleChange(e);
                    }}
                    placeholder="Cash Received"
                    className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none col-span-2"
                  />

                  {billing.paymentMode !== "Cash" && (
                    <>
                      <input
                        type="number"
                        name="online_cash"
                        value={billing.online_cash || ""}
                        onChange={handleChange}
                        placeholder="Online Paid"
                        className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none col-span-2"
                      />
                      <input
                        type="text"
                        name="bill_reference"
                        value={billing.bill_reference || ""}
                        onChange={handleChange}
                        placeholder="Bill Reference"
                        className="w-full bg-gray-50 text-gray-900 border border-gray-300 p-2.5 rounded-lg text-sm shadow-xs focus:outline-none col-span-2"
                      />
                    </>
                  )}
                </div>
              </div>

              {/* ── RIGHT: Order Summary ── */}
              <div>
                <h2 className="text-xl font-bold text-blue-900 mb-3">
                  Order Summary
                </h2>
                {loadingKot ? (
                  <p className="text-gray-500 font-medium">Loading items...</p>
                ) : groupedKotItems.length === 0 ? (
                  <p className="text-gray-500 font-medium">
                    No items found for this table.
                  </p>
                ) : (
                  <>
                    <div className="relative">
                      <div className="absolute -top-10 right-0 bg-blue-600 text-white px-3 py-1 rounded-full shadow-md z-10 text-xs font-bold">
                        Total Items: {totalItems}
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-xl shadow-xs">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-blue-50 text-blue-900 sticky top-0 border-b border-gray-200">
                          <tr>
                            <th className="p-3 font-bold">Item</th>
                            <th className="p-3 text-center font-bold">Qty</th>
                            <th className="p-3 text-right font-bold">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {groupedKotItems.map((item, idx) => (
                            <tr
                              key={idx}
                              className="hover:bg-blue-50/50 bg-white"
                            >
                              <td className="p-3 font-medium text-gray-800">{item.item_name}</td>
                              <td className="p-3 text-center font-semibold text-gray-700">
                                {item.item_qty}
                              </td>
                              <td className="p-3 text-right font-bold text-gray-900">
                                ₹
                                {formatMoney(
                                  item.item_qty * item[itemPriceField],
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4 text-sm bg-gray-50 p-4 rounded-xl border border-gray-200 text-right shadow-xs space-y-1">
                      {gstEnabled && (
                        <>
                          <p className="text-gray-700 font-medium">Taxable: ₹{formatMoney(taxable_value)}</p>
                          <p className="text-gray-700 font-medium">Tax (CGST+SGST): ₹{formatMoney(tax_value)}</p>
                        </>
                      )}
                      <p className="text-gray-700 font-medium">Subtotal: ₹{formatMoney(subtotal)}</p>
                      <p className="text-gray-700 font-medium">Discount: -₹{formatMoney(discountAmount)}</p>
                      <p className="text-gray-700 font-medium">Coupon: -₹{formatMoney(billing.couponDiscount)}</p>
                      {additionalChargeAmount > 0 && (
                        <p className="text-gray-700 font-medium">
                          Additional Charge{" "}
                          {String(chargeType) === "0"
                            ? ""
                            : `(${billing.additionalCharge}%)`}
                          : +₹{formatMoney(additionalChargeAmount)}
                        </p>
                      )}
                      <p className="text-gray-700 font-medium">Round Off: ₹{formatMoney(roundOff)}</p>
                      <p className="text-lg font-black text-green-700 mt-2 pt-2 border-t border-gray-200">
                        Grand Total: ₹{formatMoney(grandTotal)}
                      </p>
                      <p className="text-gray-700 font-medium">Cash Received: ₹{formatMoney(cashIn)}</p>
                      {onlineIn > 0 && (
                        <p className="text-gray-700 font-medium">Online Received: ₹{formatMoney(onlineIn)}</p>
                      )}
                      {returnAmount > 0 && (
                        <p className="text-base font-extrabold text-emerald-700">
                          Return to Customer: ₹{formatMoney(returnAmount)}
                        </p>
                      )}
                      {balanceDue > 0 && (
                        <p className="text-base font-extrabold text-red-600">
                          Balance Due: ₹{formatMoney(balanceDue)}
                        </p>
                      )}
                    </div>
                    <div className="mt-6 flex flex-wrap gap-3">
                      {(branchDetails?.pre_bill === 1 || branchDetails?.pre_bill === "1" || branchDetails?.pre_bill === "Yes") && (
                        <button
                          onClick={() => handlePrintBill(true)}
                          disabled={processing}
                          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm shadow-sm transition-colors"
                        >
                          {processing ? "Processing..." : "Pre-Bill Print"}
                        </button>
                      )}

                      {/* 🔵 Bluetooth Bill Print Option (Appears if bluetooth_print === "1") */}
                      {(branchDetails?.bluetooth_print === "1" || branchDetails?.bluetooth_print === 1) && (
                        <button
                          onClick={() => handleBluetoothPrint(false)}
                          disabled={processing}
                          className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm shadow-sm transition-colors"
                        >
                          {processing ? "Processing..." : "📶 Bluetooth Print"}
                        </button>
                      )}

                      <button
                        onClick={() => handlePrintBill(false)}
                        disabled={processing}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm shadow-sm transition-colors flex-1"
                      >
                        {processing ? "Processing..." : "Finalize & Print Bill"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {modalVisible && (
        <div className="fixed bottom-6 right-6 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-xl font-medium text-sm border border-gray-700 animate-fade-in">
          {modalMessage}
        </div>
      )}

      {/* SMS Response Popup Modal */}
      {smsModal.show && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 text-gray-900">
            <h3 className="text-lg font-bold mb-3 text-blue-900">SMS Gateway Response</h3>
            {smsModal.loading ? (
              <p className="py-6 text-center text-gray-500 font-medium">Sending SMS, please wait...</p>
            ) : (
              <div className="space-y-3">
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs space-y-1">
                  <p><strong className="text-gray-700">Status:</strong> <span className={smsModal.responseObj?.status === "success" ? "text-green-600 font-bold" : "text-red-600 font-bold"}>{smsModal.responseObj?.status || "Unknown"}</span></p>
                  <div>
                    <strong className="text-gray-700">Raw Response:</strong>
                    <pre className="mt-1 p-2 bg-gray-100 rounded text-[11px] overflow-x-auto whitespace-pre-wrap text-gray-800 font-mono">
                      {JSON.stringify(smsModal.responseObj, null, 2)}
                    </pre>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSmsModal({ show: false, loading: false, responseObj: null });
                    navigate("/orders");
                  }}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors mt-2"
                >
                  Close & Continue
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}

export default Checkout;