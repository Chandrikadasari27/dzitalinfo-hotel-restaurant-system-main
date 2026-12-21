import Layout from "../components/Layout";
import { API_BASE } from "../api/config";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import Select from "react-select";

function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, branch } = useAuth();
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
    backgroundColor: "#172554",
    borderColor: "#2563eb",
    minHeight: "42px",
  }),
  singleValue: (provided) => ({
    ...provided,
    color: "#fff",
  }),
  input: (provided) => ({
    ...provided,
    color: "#fff",
  }),
  placeholder: (provided) => ({
    ...provided,
    color: "#94a3b8",
  }),
  menu: (provided) => ({
    ...provided,
    backgroundColor: "#172554",
    zIndex: 9999,
  }),
  option: (provided, state) => ({
    ...provided,
    backgroundColor: state.isFocused ? "#1d4ed8" : "#172554",
    color: "#fff",
  }),
};


  /* ── Admin PIN state ── */
  const [discountInput, setDiscountInput] = useState("");
  const [discountApproved, setDiscountApproved] = useState(false);
  const [discountStatus, setDiscountStatus] = useState(""); // Pending | Approved | ""
  const [discountId, setDiscountId] = useState(null);
  const discountSubmitting = useRef(false);
  // 🗂️ Per-table discount cache — saves discount state when switching tables
  const tableDiscountCache = useRef({});
  
  
 useEffect(() => {
 if (location.state?.table) {
    const table = location.state.table;

    setSelectedTable(table);

    fetchKotDetails(table.table_name);

    if (table.table_id) {
        fetchAdditionalCharge(table.table_id);
    }

    restoreDiscountFromCache(table.table_name);

    // Auto submit for Take Away
    if (table.table_name.trim().toLowerCase() === "take away") {
        setTimeout(() => {
            handlePrintBill(false);
        }, 1000);
    }

    window.history.replaceState({}, document.title);
}
}, [location.state]);

useEffect(() => {
  if (
    selectedTable &&
    selectedTable.table_name.trim().toLowerCase() === "take away" &&
    kotItems.length > 0 &&
    !processing
  ) {
    const timer = setTimeout(() => {
      handlePrintBill(false); // Finalize + Print automatically
    }, 500);

    return () => clearTimeout(timer);
  }
}, [selectedTable, kotItems]);

  /* ── All original fetch logic UNTOUCHED ── */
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

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get_table_kot&condition=branch&branch=${branch}`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.status === "success") setTables(d.data || []);
      })
      .catch(console.error);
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

  const fetchKotDetails = async (tableName) => {
    setLoadingKot(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(tableName)}&condition=branch&branch=${branch}`,
      );
      const data = await res.json();
      setKotItems(data?.status === "success" ? data.data : []);
    } catch (e) {
      console.error(e);
      setKotItems([]);
    }
    setLoadingKot(false);
  };

  const fetchAdditionalCharge = async (tableId) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&branch=${branch}&table=tables`,
      );
      const data = await res.json();
      if (Array.isArray(data)) {
        const sel = data.find((t) => String(t.table_id) === String(tableId));
        if (sel?.additional_charge_per)
          setBilling((p) => ({
            ...p,
            additionalCharge: Number(sel.additional_charge_per),
          }));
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
        // ✅ Exclude "Used" records — those belong to already-completed bills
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

  // 💾 Save current table's discount state to cache
  const saveDiscountToCache = (tableName) => {
    if (!tableName) return;
    tableDiscountCache.current[tableName] = {
      discountInput,
      discountApproved,
      discountStatus,
      discountId,
    };
  };

  // ♻️ Restore discount from cache (fast) or DB (fallback)
  const restoreDiscountFromCache = (tableName) => {
    const cached = tableDiscountCache.current[tableName];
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
      fetchActiveDiscount(tableName);
    }
  };

  const handleSelectTable = (table) => {
    // Save current table discount before switching
    if (selectedTable) saveDiscountToCache(selectedTable.table_name);
    // Reset discount for new table selection
    setDiscountInput("");
    setDiscountApproved(false);
    setDiscountStatus("");
    setDiscountId(null);
    setBilling((p) => ({ ...p, discount: 0 }));
    setSelectedTable(table);
    fetchKotDetails(table.table_name);
    fetchAdditionalCharge(table.table_id);
    // Restore from cache or fetch from DB
    restoreDiscountFromCache(table.table_name);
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

  /* ── Admin PIN logic ── */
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

  // 🔄 Auto-poll every 4 seconds while Pending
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

  /* ── Calculations ── */
  const gstEnabled = branchDetails?.gst_bill === "Yes";
  const itemPriceField = gstEnabled ? "item_taxable_price" : "item_price";
  const subtotal = kotItems.reduce(
    (s, i) => s + Number(i.total_amount || 0),
    0,
  );
  const taxable_value = gstEnabled
    ? kotItems.reduce((s, i) => s + Number(i.total_taxable_value || 0), 0)
    : 0;
  const tax_value = gstEnabled
    ? kotItems.reduce((s, i) => s + Number(i.total_tax_value || 0), 0)
    : 0;
  const discountAmount = (subtotal * billing.discount) / 100;
  const additionalChargeAmount = (subtotal * billing.additionalCharge) / 100;
  const grandTotalRaw =
    subtotal - discountAmount - billing.couponDiscount + additionalChargeAmount;
  const roundOff = Math.round(grandTotalRaw) - grandTotalRaw;
  const grandTotal = Math.round(grandTotalRaw);
  const totalItems = kotItems.reduce((s, i) => s + Number(i.item_qty || 0), 0);
  const formatMoney = (v) => Number(v).toFixed(2);

  /* ── Transaction number ── */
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

  /* ── submitBilling ── */
  const submitBilling = async () => {
    if (!selectedTable) return false;
    const serviceTypeName = kotItems.length > 0 ? kotItems[0].service_type_name : "";

    const payload = {
      transaction_number,
      customer_id: selectedAccount || "",
      table_id: selectedTable.table_id,
      table_name: selectedTable.table_name,
      customer_name: billing.name,
      service_type_name: serviceTypeName,
      customer_mobile: billing.mobile,
      customer_gstin: billing.gstin,
      bill_reference: billing.bill_reference,
      discount: Number(billing.discount).toFixed(2),
      coupon_code: billing.couponCode,
      coupon_discount: Number(billing.couponDiscount).toFixed(2),
      additional_charge: Number(billing.additionalCharge).toFixed(2),
      additional_charge_amount: Number(additionalChargeAmount).toFixed(2),
      payment_mode: billing.paymentMode,
      cash: Number(billing.cash).toFixed(2),
      online_cash: Number(billing.online_cash).toFixed(2),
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
        day_srno: item.day_srno || "",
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
        // Clear discount cache
        if (selectedTable) {
          delete tableDiscountCache.current[selectedTable.table_name];
        }

        // Close pending/approved discounts for this table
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
        return true; // ✅ Successfully saved to database
      } else {
        alert("Server error during billing submission: " + (data?.message || "Unknown error"));
        return false;
      }
    } catch (e) {
      console.error("Network or API error during billing submission:", e);
      alert("Network error! Could not save bill to database. Please check your internet connection.");
      return false; // ❌ Failed to save
    }
  };

  /* ── handlePrintBill ── */
  /* ── handlePrintBill ── */
  const handlePrintBill = async (prePrint = false) => {
    if (processing) return;
    setProcessing(true);
    
    // ✅ If it's a final bill, wait for database insertion to complete successfully first
    if (!prePrint) {
      const isSuccess = await submitBilling();
      if (!isSuccess) {
        setProcessing(false); // Unlock screen so user can retry
        return; // 🛑 STOP HERE! Do not print or navigate if DB save failed
      }
    }
    
    if (!selectedTable) {
      setProcessing(false);
      return;
    }
  
    const formatMoney = (v) => Number(v || 0).toFixed(2);
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const printContent = `
    <html>
    <head>
      <style>
        body { font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 5px; color: #000; font-weight: bold; font-size: 16px; }
        .center { text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; font-weight: bold; font-size: 16px; }
        th { border-bottom: 2px solid #000; padding: 5px 0; text-align: left; }
        td { padding: 4px 0; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .totals { border-top: 2px solid #000; margin-top: 10px; padding-top: 5px; font-weight: bold; font-size: 18px; }
        .flex-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
        .footer { margin-top: 15px; text-align: center; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="center">
        <div style="font-size: 22px; font-weight: bold;">${prePrint ? '*** PRE-BILL ***' : ''}</div>
        <div style="font-size: 20px; margin-top: 4px;">${branchDetails?.name || ""}</div>
        <div>${branchDetails?.address || ""}</div>
        <div>Order: ${transaction_number}</div>
        <div class="totals" style="text-align: left; margin-top: 10px; font-size: 16px;">
          <div class="flex-row"><span>Date: ${dd}/${mm}/${yyyy} ${timeStr}</span><span>Table: ${selectedTable?.table_name}</span></div>
          ${billing.name ? `<p>Name: ${billing.name}</p>` : ""}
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
          ${kotItems.map((i) => `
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
        <div class="flex-row" style="font-size: 20px; margin-top: 5px;"><span>Grand Total:</span><span>${formatMoney(grandTotal)}</span></div>
      </div>

      <div class="footer">
        ${!prePrint ? `<p>Payment: ${billing.paymentMode}</p>` : ""}
        ${!prePrint && billing.paymentMode !== "Cash" && billing.bill_reference ? `<p><b>Online Ref No:</b> ${billing.bill_reference}</p>` : ""}
        <p>KOT Tokens: ${Array.from(new Set(kotItems.map((item) => String(item.day_srno || "").trim()).filter((sr) => sr !== "" && sr !== "0" && sr !== "—"))).join(", ")}</p>
        <p>${companyDetails?.terms_and_conditions || ""}</p>
        <p>${prePrint ? '*** ESTIMATE / PRE-BILL ONLY ***' : '✅ Thank you for dining with us!'}</p>
      </div>

      <script>window.onload=function(){window.print();window.onafterprint=function(){window.close();};setTimeout(()=>window.close(),2000);}</script>
    </body>
    </html>`;

    const newWin = window.open("", "_blank");
    if (!newWin) {
      alert("Popup blocked! Please allow popups for this site to print bills.");
      setProcessing(false);
      return;
    }

    newWin.document.write(printContent);
    newWin.document.close();
    
    setTimeout(() => {
      setProcessing(false);
      if (!prePrint) {
        navigate("/orders");
      }
    }, 2500);
  };

  const resetAll = () => {
    // ✅ FIX: Don't save stale discount back to cache when going back to table list.
    // Instead, clear the cache entry so the next visit fetches fresh from DB.
    if (selectedTable) {
      delete tableDiscountCache.current[selectedTable.table_name];
    }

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

  /* ════════════════ RENDER ════════════════ */
  return (
    <Layout>
      <div className="min-h-screen bg-black text-white p-3 md:p-6">
        <div className="max-w-6xl mx-auto bg-black/80 backdrop-blur-lg rounded-2xl shadow-2xl p-4 md:p-8 border border-blue-700">
          {/* ── TABLE SELECTION ── */}
          {!selectedTable ? (
            <>
              <h2 className="text-xl font-semibold text-blue-300 mb-4">
                Select a Table
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {tables.map((t) => (
                  <button
                    key={t.table_id}
                    onClick={() => handleSelectTable(t)}
                    className="bg-gradient-to-br from-blue-950 to-black hover:from-blue-900 hover:to-black text-white p-4 rounded-lg border border-blue-600 shadow"
                  >
                    <div className="text-sm font-bold">{t.table_name}</div>
                    <div
                      className={`mt-1 text-xs ${t.table_booked_status === "0" ? "text-green-400" : "text-red-400"}`}
                    >
                      Occupied
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* ── LEFT: Customer Info + Discount PIN ── */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold text-blue-300">
                    Checkout - {selectedTable.table_name}
                  </h2>
                  <button
                    onClick={resetAll}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
                  >
                    Back to Tables
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">

                  {/* Searchable Account Select */}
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

                  <input
                    type="text"
                    name="name"
                    value={billing.name}
                    onChange={handleChange}
                    placeholder="Customer Name"
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                  />
                  <input
                    type="text"
                    name="mobile"
                    value={billing.mobile}
                    onChange={handleChange}
                    placeholder="Mobile Number"
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                  />
                  <input
                    type="text"
                    name="gstin"
                    value={billing.gstin}
                    onChange={handleChange}
                    placeholder="GSTIN"
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                  />

                  {/* ── DISCOUNT FIELD WITH ADMIN PIN ── */}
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
                        className="flex-1 bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                        style={{
                          opacity:
                            discountApproved || discountStatus === "Pending"
                              ? 0.6
                              : 1,
                        }}
                      />
                      {/* Step 1: No request yet — show Request Approval */}
                      {!discountApproved && discountStatus === "" && (
                        <button
                          onClick={handleDiscountApplyClick}
                          disabled={
                            !discountInput || Number(discountInput) === 0
                          }
                          className="bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white px-3 py-1 rounded text-sm font-semibold whitespace-nowrap"
                        >
                          Request Approval
                        </button>
                      )}
                      {/* Step 2: Pending — waiting for admin */}
                      {discountStatus === "Pending" && (
                        <div className="flex items-center gap-1">
                          <span className="text-yellow-400 text-xs font-semibold animate-pulse px-2 py-1 bg-yellow-900/40 border border-yellow-700 rounded whitespace-nowrap">
                            ⏳ Waiting...
                          </span>
                          <button
                            onClick={pollDiscountStatus}
                            className="bg-blue-700 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs font-semibold"
                          >
                            ↻
                          </button>
                          <button
                            onClick={cancelDiscount}
                            className="bg-red-800 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Approved badge */}
                    {discountApproved && (
                      <div className="mt-2 flex items-center justify-between bg-green-900/50 border border-green-600 rounded-lg px-3 py-2">
                        <span className="text-xs text-green-400 font-semibold">
                          ✅ {discountInput}% discount approved
                        </span>
                        <button
                          onClick={cancelDiscount}
                          className="text-xs text-red-400 hover:text-red-300 underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Coupon */}
                  <div className="col-span-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      name="couponCode"
                      value={billing.couponCode}
                      onChange={handleChange}
                      placeholder="Enter Coupon Code"
                      readOnly={couponApplied}
                      className={`flex-1 bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm ${couponApplied ? "opacity-60 cursor-not-allowed" : ""}`}
                    />
                    <button
                      onClick={handleApplyCoupon}
                      disabled={couponApplied}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm"
                    >
                      Apply
                    </button>
                  </div>

                  {/* Additional charge + payment */}
                  <input
                    type="number"
                    name="additionalCharge"
                    value={billing.additionalCharge || ""}
                    onChange={handleChange}
                    placeholder="Additional Charge %"
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm mt-2"
                  />
                  <select
                    name="paymentMode"
                    value={billing.paymentMode}
                    onChange={handleChange}
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm mt-2"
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
                    value={billing.cash || ""}
                    onChange={handleChange}
                    placeholder="Cash Paid"
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                  />

                  {billing.paymentMode !== "Cash" && (
                    <>
                      <input
                        type="number"
                        name="online_cash"
                        value={billing.online_cash || ""}
                        onChange={handleChange}
                        placeholder="Online Paid"
                        className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                      />
                      <input
                        type="text"
                        name="bill_reference"
                        value={billing.bill_reference || ""}
                        onChange={handleChange}
                        placeholder="Bill Reference"
                        className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                      />
                    </>
                  )}
                </div>
              </div>

              {/* ── RIGHT: Order Summary ── */}
              <div>
                <h2 className="text-xl font-semibold text-blue-300 mb-3">
                  Order Summary
                </h2>
                {loadingKot ? (
                  <p className="text-gray-400">Loading items...</p>
                ) : kotItems.length === 0 ? (
                  <p className="text-gray-400">
                    No items found for this table.
                  </p>
                ) : (
                  <>
                    <div className="absolute top-0 right-0 bg-blue-600 text-white px-3 py-1 rounded-full shadow-lg z-10 text-sm">
                      Total Items: {totalItems}
                    </div>
                    <div className="max-h-64 overflow-y-auto border border-blue-600 rounded">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-blue-800/60 sticky top-0">
                          <tr>
                            <th className="p-2">Item</th>
                            <th className="p-2 text-center">Qty</th>
                            <th className="p-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {kotItems.map((item, idx) => (
                            <tr
                              key={idx}
                              className="border-t border-blue-700 bg-blue-800/40"
                            >
                              <td className="p-2">{item.item_name}</td>
                              <td className="p-2 text-center">
                                {item.item_qty}
                              </td>
                              <td className="p-2 text-right">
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
                    <div className="mt-4 text-sm bg-blue-950/50 p-3 rounded-lg border border-blue-700 text-right">
                      {gstEnabled && (
                        <>
                          <p>Taxable: ₹{formatMoney(taxable_value)}</p>
                          <p>Tax (CGST+SGST): ₹{formatMoney(tax_value)}</p>
                        </>
                      )}
                      <p>Subtotal: ₹{formatMoney(subtotal)}</p>
                      <p>Discount: -₹{formatMoney(discountAmount)}</p>
                      <p>Coupon: -₹{formatMoney(billing.couponDiscount)}</p>
                      <p>
                        Additional Charge: +₹
                        {formatMoney(additionalChargeAmount)}
                      </p>
                      <p>Round Off: ₹{formatMoney(roundOff)}</p>
                      <p className="text-lg font-bold text-green-400 mt-2">
                        Grand Total: ₹{formatMoney(grandTotal)}
                      </p>
                    </div>
                   <div className="mt-6 flex flex-wrap gap-3">
  {/* Show Pre-Bill button ONLY if branch pre_bill setting is enabled (1 or Yes) */}
  {(branchDetails?.pre_bill === 1 || branchDetails?.pre_bill === "1" || branchDetails?.pre_bill === "Yes") && (
    <button
      onClick={() => handlePrintBill(true)} // true = prePrint mode (no DB submission)
      disabled={processing}
      className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded font-bold"
    >
      {processing ? "Processing..." : "Pre-Bill Print"}
    </button>
  )}

  <button
    onClick={() => handlePrintBill(false)} // false = final bill submission + print
    disabled={processing}
    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded font-bold"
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

      {/* Toast */}
      {modalVisible && (
        <div className="fixed bottom-6 right-6 bg-gray-800 text-white px-4 py-2 rounded shadow-lg animate-fade-in">
          {modalMessage}
        </div>
      )}
    </Layout>
  );
}

export default Checkout;
