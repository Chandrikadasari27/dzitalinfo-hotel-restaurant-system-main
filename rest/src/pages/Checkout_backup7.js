import Layout from "../components/Layout";
import { API_BASE } from "../api/config";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

function Checkout() {
  const navigate = useNavigate();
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
  const [discountOtpBox, setDiscountOtpBox] = useState(false);
  const [discountOtp, setDiscountOtp] = useState("");
  const [discountApproved, setDiscountApproved] = useState(false);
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

  const [modalMessage, setModalMessage] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [couponApplied, setCouponApplied] = useState(false);
  const [processing, setProcessing] = useState(false);

  // ✅ Fetch Branch Details
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${branch}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setBranchDetails(data[0]);
      })
      .catch((err) => console.error("Error fetching branch details:", err));
  }, [branch]);

  // ✅ Fetch Tables
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_active_table&transac=get_table_kot&condition=branch&branch=${branch}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (data?.status === "success") setTables(data.data || []);
      })
      .catch((err) => console.error("Error fetching tables:", err));
  }, [branch]);

  // ✅ Fetch Company Details
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (data?.status === "ok" && data.data?.length > 0) {
          setCompanyDetails(data.data[0]);
        }
      })
      .catch((err) => console.error("Error fetching company details:", err));
  }, []);

  // ✅ Fetch Payment Modes
  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payment_modes&condition=status`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setPaymentModes(data);
        } else {
          console.error("Unexpected response format:", data);
        }
      })
      .catch((err) => console.error("Error fetching payment modes:", err));
  }, []);

  useEffect(() => {
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=accounts&transac=get&condition=status`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAccounts(data);
        }
      })
      .catch(console.error);
  }, []);
  const fetchKotDetails = async (tableName) => {
    setLoadingKot(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=get_kot_details_by_table&transac=get_table_kot&table_name_url=${encodeURIComponent(
          tableName,
        )}&condition=branch&branch=${branch}`,
      );
      const data = await res.json();
      setKotItems(data?.status === "success" ? data.data : []);
    } catch (err) {
      console.error("Error fetching KOT:", err);
      setKotItems([]);
    }
    setLoadingKot(false);
  };

  const handleSelectTable = (table) => {
    setSelectedTable(table);
    fetchKotDetails(table.table_name);

    // 🔥 fetch & auto-set additional charge %
    fetchAdditionalCharge(table.table_id);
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

  useEffect(() => {
    if (modalVisible) {
      const timer = setTimeout(() => setModalVisible(false), 2500);
      return () => clearTimeout(timer);
    }
  }, [modalVisible]);

  const gstEnabled = branchDetails?.gst_bill === "Yes";
  const itemPriceField = gstEnabled ? "item_taxable_price" : "item_price";

  const subtotal = kotItems.reduce(
    (sum, i) => sum + Number(i.total_amount || 0),
    0,
  );
  const taxable_value = gstEnabled
    ? kotItems.reduce((sum, i) => sum + Number(i.total_taxable_value || 0), 0)
    : 0;
  const tax_value = gstEnabled
    ? kotItems.reduce((sum, i) => sum + Number(i.total_tax_value || 0), 0)
    : 0;

  const discountAmount = (subtotal * billing.discount) / 100;
  const additionalChargeAmount = (subtotal * billing.additionalCharge) / 100;
  const grandTotalRaw =
    subtotal - discountAmount - billing.couponDiscount + additionalChargeAmount;
  const roundOff = Math.round(grandTotalRaw) - grandTotalRaw;
  const grandTotal = Math.round(grandTotalRaw);

  const totalItems = kotItems.reduce(
    (sum, i) => sum + Number(i.item_qty || 0),
    0,
  );
  const formatMoney = (value) => Number(value).toFixed(2);

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const ms = String(now.getMilliseconds()).padStart(3, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  const transaction_number = `${yyyy}${mm}${dd}${hh}${min}${ss}${ms}${rand}`;

  const submitBilling = async () => {
    if (!selectedTable) return;

    const payload = {
      transaction_number: transaction_number,
      customer_id: selectedAccount || "",
      table_id: selectedTable.table_id,
      table_name: selectedTable.table_name,
      customer_name: billing.name,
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
    } catch (err) {
      console.error("Error submitting billing:", err);
    }
  };

  const fetchAdditionalCharge = async (tableId) => {
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&branch=${branch}&table=tables`,
      );
      const data = await res.json();

      if (Array.isArray(data)) {
        const selected = data.find(
          (t) => String(t.table_id) === String(tableId),
        );

        if (selected && selected.additional_charge_per) {
          setBilling((prev) => ({
            ...prev,
            additionalCharge: Number(selected.additional_charge_per),
          }));
        }
      }
    } catch (error) {
      console.error("Error fetching additional charge:", error);
    }
  };

  const handlePrintBill = async (prePrint = false) => {
    if (processing) return;
    setProcessing(true);

    if (!prePrint) await submitBilling();

    if (!selectedTable) return;

    const footerNote = `Generated by ${username} @ ${branch} on ${new Date().toLocaleString()}`;

    // ✅ Helper to safely show a line only if value > 0 or non-empty
    const showLine = (label, value, prefix = "₹") => {
      if (
        value === null ||
        value === undefined ||
        value === "" ||
        Number(value) === 0
      )
        return "";
      return `<p>${label}: ${prefix}${formatMoney(value)}</p>`;
    };

    // ✅ Conditional Online Reference
    const showOnlineRef =
      billing.paymentMode !== "Cash" &&
      billing.bill_reference &&
      billing.bill_reference.trim() !== ""
        ? `<p><b>Online Ref No:</b> ${billing.bill_reference}</p>`
        : "";

    const printContent = `
    <html>
      <head>
        <title>Bill - ${selectedTable?.table_name}</title>
        <style>
          body { font-family: monospace; padding: 10px; width: 300px; color: #000; position: relative; }
          h2 { text-align: center; margin-bottom: 10px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 4px; text-align: left; }
          td:last-child, th:last-child { text-align: right; }
          .totals p { margin: 4px 0; }
          .footer { margin-top: 20px; font-size: 12px; border-top: 1px dashed #000; padding-top: 6px; text-align: center; }
          .footer-note { margin-top: 6px; font-size: 10px; text-align: center; color: #444; }
          .watermark { position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0.1; z-index: 0; }
        </style>
      </head>
      <body>
        ${
          prePrint
            ? `<div class="watermark">${Array(20)
                .fill("<span>PREVIEW ONLY</span>")
                .join("")}</div>`
            : ""
        }
        <h2>${prePrint ? "Pre-Bill" : "Final Bill"} - ${
          selectedTable?.table_name
        }</h2>
        ${
          branchDetails
            ? `<p style="text-align:center;"><b>${branchDetails.name}</b></p><p style="text-align:center;">${branchDetails.address}</p>`
            : ""
        }
       <p><b>Date:</b> ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</p>
        ${
          !prePrint
            ? `
          ${transaction_number ? `<p><b>Order - </b> ${transaction_number}</p>` : ""}
`
            : ""
        }
       ${
         !prePrint
           ? `
          ${billing.name ? `<p><b>Name:</b> ${billing.name}</p>` : ""}
          ${billing.mobile ? `<p><b>Mobile:</b> ${billing.mobile}</p>` : ""}
          ${billing.gstin ? `<p><b>GSTIN:</b> ${billing.gstin}</p>` : ""}
`
           : ""
       }

       <table border="1" style="width:100%; border-collapse: collapse; font-size: 16px; font-weight: bold;">
  <tr>
    <th style="padding: 4px; text-align: left; font-size: 16px; font-weight: bold;">Item</th>
    <th style="padding: 4px; text-align: center; font-size: 16px; font-weight: bold;">Qty</th>
    <th style="padding: 4px; text-align: right; font-size: 16px; font-weight: bold;">Total</th>
  </tr>
  ${kotItems
    .map(
      (i) => `
      <tr>
        <td style="padding: 4px; font-size: 16px; font-weight: bold;">${i.item_name}</td>
        <td style="padding: 4px; text-align: center; font-size: 16px; font-weight: bold;">${i.item_qty}</td>
        <td style="padding: 4px; text-align: right; font-size: 16px; font-weight: bold;">₹${formatMoney(
          i.item_qty * i[itemPriceField],
        )}</td>
      </tr>`,
    )
    .join("")}
</table>


        <div class="totals" style="text-align: right;">
          ${
            gstEnabled
              ? `<p>Taxable: ₹${formatMoney(taxable_value)}</p>
                 <p>Tax (CGST+SGST): ₹${formatMoney(tax_value)}</p>`
              : ""
          }
          <p>Subtotal: ₹${formatMoney(subtotal)}</p>
          ${showLine("Discount", discountAmount)}
          ${showLine("Coupon", billing.couponDiscount)}
          ${showLine("Additional Charge", additionalChargeAmount)}
          ${showLine("Round Off", roundOff)}
          <p><b>Grand Total: ₹${formatMoney(grandTotal)}</b></p>
          <p>Payment Mode: ${billing.paymentMode}</p>
          ${showLine("Cash Paid", billing.cash)}
          ${showLine("Online Paid", billing.online_cash)}
          ${showOnlineRef}
        </div>

        <div class="footer">
          ${
            companyDetails?.terms_and_conditions
              ? `<p>${companyDetails.terms_and_conditions}</p>`
              : ""
          }
          <p>✅ Thank you for dining with us!</p>
          <div class="footer-note">${footerNote}</div>
        </div>

        <script>
          window.onload = function(){
            window.print();
            window.onafterprint = function(){ window.close(); };
            setTimeout(()=>window.close(),2000);
          }
        </script>
      </body>
    </html>
  `;

    const newWin = window.open("", "_blank");
    newWin.document.write(printContent);
    newWin.document.close();

    setTimeout(() => {
      setProcessing(false);
      if (!prePrint) navigate("/orders");
    }, 2500);
  };

  const resetAll = () => {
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
  };

  return (
    <Layout>
      <div className="min-h-screen bg-black text-white p-3 md:p-6">
        <div className="max-w-6xl mx-auto bg-black/80 backdrop-blur-lg rounded-2xl shadow-2xl p-4 md:p-8 border border-blue-700">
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
                      className={`mt-1 text-xs ${
                        t.table_booked_status === "0"
                          ? "text-green-400"
                          : "text-red-400"
                      }`}
                    >
                      Occupied
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Customer Info */}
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
                  <select
                    value={selectedAccount}
                    onChange={(e) => {
                      const accId = e.target.value;

                      setSelectedAccount(accId);

                      const acc = accounts.find(
                        (a) => String(a.id) === String(accId),
                      );

                      if (acc) {
                        setSelectedAccountDetails(acc);

                        setBilling((prev) => ({
                          ...prev,
                          name: prev.name || acc.account_name || "",
                          mobile: prev.mobile || acc.mobile_number || "",
                          gstin: prev.gstin || acc.gstin || "",
                          address: prev.address || acc.address || "",
                        }));
                      }
                    }}
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm mt-2"
                  >
                    <option value="">Select Account</option>

                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.account_name}
                      </option>
                    ))}
                  </select>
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
                  <input
                    type="number"
                    name="discount"
                    value={billing.discount || ""}
                    onChange={handleChange}
                    placeholder="Discount %"
                    className="w-full bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm"
                  />

                  <div className="col-span-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      name="couponCode"
                      value={billing.couponCode}
                      onChange={handleChange}
                      placeholder="Enter Coupon Code"
                      readOnly={couponApplied}
                      className={`flex-1 bg-blue-950 text-white border border-blue-600 p-2 rounded text-sm ${
                        couponApplied ? "opacity-60 cursor-not-allowed" : ""
                      }`}
                    />
                    <button
                      onClick={handleApplyCoupon}
                      disabled={couponApplied}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm"
                    >
                      Apply
                    </button>
                  </div>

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
                      paymentModes.map((mode) => (
                        <option key={mode.id} value={mode.name}>
                          {mode.name}
                        </option>
                      ))
                    ) : (
                      <option>Loading...</option>
                    )}
                  </select>

                  {/* Payment Fields */}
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

              {/* Order Summary */}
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
                      <button
                        onClick={() => handlePrintBill(true)}
                        disabled={processing}
                        className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded"
                      >
                        {processing ? "Processing..." : "Pre-Print Bill"}
                      </button>
                      <button
                        onClick={() => handlePrintBill(false)}
                        disabled={processing}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded"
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
        <div className="fixed bottom-6 right-6 bg-gray-800 text-white px-4 py-2 rounded shadow-lg animate-fade-in">
          {modalMessage}
        </div>
      )}
    </Layout>
  );
}

export default Checkout;
