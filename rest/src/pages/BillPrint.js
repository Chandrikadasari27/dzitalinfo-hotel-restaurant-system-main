import { useEffect, useState } from "react";
import { API_BASE } from "../api/config";
import { useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function BillPrint() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { username, branch, clientCode: contextClientCode, isAuthenticated } = useAuth();

  const transaction_number =
    params.transaction_number ||
    params.id ||
    params.txn ||
    params.transactionNumber ||
    "";

  // Extract client_code from query params if passed externally (e.g. direct link share)
  const clientCode = searchParams.get("client_code") || contextClientCode;

  const [billData, setBillData] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [footerText, setFooterText] = useState("");
  const [branchDetails, setBranchDetails] = useState(null);
  const [mobileInput, setMobileInput] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [isMobileVerified, setIsMobileVerified] = useState(false);

  // Fetch Bill Data with client_code support via query param or fetch interceptor
  useEffect(() => {
    if (!transaction_number) {
      setErrorMsg("Transaction number missing in URL.");
      setLoading(false);
      return;
    }

    let fullUrl = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get_bill_details_by_transaction_number&transaction_number=${transaction_number}`;
    if (clientCode) {
      fullUrl += `&client_code=${encodeURIComponent(clientCode)}`;
    }

    fetch(fullUrl)
      .then((res) => res.json())
      .then((data) => {
        const data1 = data?.data1 || data?.data || null;
        const data2 = data?.data2 ?? data?.items ?? data?.kot_items ?? null;

        // Extract branch from bill response data if context branch is missing
        const extractedBranch = data1?.branch || (Array.isArray(data1) && data1[0]?.branch) || null;

        let normalizedItems = [];
        if (Array.isArray(data2)) {
          normalizedItems = data2;
        } else if (data2 && typeof data2 === "object") {
          normalizedItems = Object.values(data2);
        } else if (typeof data2 === "string") {
          try {
            const parsed = JSON.parse(data2);
            if (Array.isArray(parsed)) normalizedItems = parsed;
            else if (parsed && typeof parsed === "object")
              normalizedItems = Object.values(parsed);
          } catch (e) {
            console.warn("Could not parse data2 string:", e);
          }
        }

        normalizedItems = normalizedItems.map((it) => ({
          ...it,
          item_qty: Number(it?.item_qty || 0),
          item_price: Number(it?.item_price || 0),
          item_taxable_price: Number(it?.item_taxable_price || it?.item_price || 0),
        }));

        setBillData({
          raw: data,
          data1: Array.isArray(data1) ? data1 : data1 ? [data1] : [],
        });
        setItems(normalizedItems);

        // Fetch company footer data explicitly with client_code
        let companyUrl = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company`;
        if (clientCode) companyUrl += `&client_code=${encodeURIComponent(clientCode)}`;
        
        fetch(companyUrl)
          .then((res) => res.json())
          .then((compRes) => {
            if (compRes?.status === "ok" && compRes?.data?.length > 0) {
              setFooterText(compRes.data[0].terms_and_conditions || "");
            }
          })
          .catch((err) => console.error("❌ Error fetching company footer:", err));

        // Fetch branch details using context branch or bill branch fallback
        const targetBranch = branch || extractedBranch;
        if (targetBranch) {
          let branchUrl = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${targetBranch}`;
          if (clientCode) branchUrl += `&client_code=${encodeURIComponent(clientCode)}`;

          fetch(branchUrl)
            .then((res) => res.json())
            .then((branchRes) => {
              if (Array.isArray(branchRes) && branchRes.length > 0) {
                setBranchDetails(branchRes[0]);
              }
            })
            .catch((err) => console.error("Error fetching branch details:", err));
        }

        if (
          (Array.isArray(data1) && data1.length === 0) &&
          normalizedItems.length === 0
        ) {
          setErrorMsg("No bill data found for this transaction.");
        } else {
          setErrorMsg("");
        }
      })
      .catch((err) => {
        console.error("🔥 Error fetching bill details:", err);
        setErrorMsg("Error fetching bill details.");
      })
      .finally(() => setLoading(false));
  }, [transaction_number, clientCode, branch]);

  const company = (billData && billData.data1 && billData.data1[0]) || {};
  const isCancelled = Number(company.cancel_status) === 1;

  const normalizeMobile = (num) =>
    String(num || "").replace(/\D/g, "").slice(-10);

  const handleVerifyMobile = (e) => {
    e.preventDefault();
    const regMobile = normalizeMobile(company?.customer_mobile);
    const enteredMobile = normalizeMobile(mobileInput);

    if (!regMobile || regMobile.length !== 10) {
      setMobileError("Registered mobile number not found for this bill.");
      return;
    }

    if (enteredMobile.length !== 10 || enteredMobile !== regMobile) {
      setMobileError(
        "Mobile number does not match. Please enter the registered 10-digit mobile number.",
      );
      return;
    }

    setMobileError("");
    setIsMobileVerified(true);
  };

  const gstEnabled = branchDetails?.gst_bill === "Yes";
  const showLogo =
  String(branchDetails?.show_logo_on_bill ?? "0") === "1" &&
  Boolean(branchDetails?.logo_image);

const logoUrl = showLogo
  ? new URL(
      API_BASE.replace(/[^/]*$/, "") + "uploads/logo/" + branchDetails.logo_image,
      window.location.origin
    ).href
  : "";
    const showQr =
    String(branchDetails?.show_qr_on_bill ?? "0") === "1" &&
    Boolean(branchDetails?.qr_image);

  const qrUrl = showQr
    ? new URL(
        API_BASE.replace(/[^/]*$/, "") + "uploads/qr/" + branchDetails.qr_image,
        window.location.origin
      ).href
    : "";

  const subtotal = Number(company.subtotal || 0);
  const discountAmount = Number(company.invoice_disc_amt || 0);
  const couponDiscount = Number(company.coupon_discount || 0);
  const additionalCharges = Number(company.invoice_additional_charges || 0);
  const invoice_taxable = gstEnabled ? Number(company.invoice_taxable || 0) : 0;
  const invoice_tax_amt = gstEnabled ? Number(company.invoice_tax_amt || 0) : 0;
  const grandTotal = Number(company.invoice_value || 0);
  const adjust_amount = Number(company.adjust_amount || 0);
  const cash = Number(company.cash || 0);
  const online_cash = Number(company.online_cash || 0);
  const bill_reference = company.bill_reference;

  const formatDateTime = (date) => {
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, "0");
    const mi = String(date.getMinutes()).padStart(2, "0");
    const ss = String(date.getSeconds()).padStart(2, "0");
    return `${dd}-${mm}-${yyyy} ${hh}:${mi}:${ss}`;
  };
  
  const uniqueKotNos = Array.from(
    new Set(
      items
        .map((i) => String(i.kot_day_srno || "").trim())
        .filter((sr) => sr !== "" && sr !== "0" && sr !== "—")
    )
  ).sort((a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return a.localeCompare(b);
  });

  const displayKotString = uniqueKotNos.length > 0 ? uniqueKotNos.join(", ") : "—";

  // 🔵 Bluetooth Bill Print Handler via RawBT App Integration
  const handleBluetoothPrint = () => {
    try {
      const lineSeparator = "--------------------------------\n";
      let printText = `       ${branchDetails?.name || "RESTAURANT"}       \n`;
      if (branchDetails?.address) printText += `     ${branchDetails.address}\n`;
      printText += lineSeparator;
      if (isCancelled) printText += `         *** CANCELLED ***      \n`;
      printText += `ORDER: ${transaction_number}\n`;
      printText += `KOTs:  ${displayKotString}\n`;
      printText += `DATE:  ${company.invoice_date || "-"} ${company.invoice_time || ""}\n`;
      if (company.room) printText += `ROOM:  ${company.room}\n`;
      if (company.customer_name) printText += `NAME:  ${company.customer_name}\n`;
      if (company.customer_mobile) printText += `MOB:   ${company.customer_mobile}\n`;
      printText += lineSeparator;
      printText += `ITEM             QTY    TOTAL   \n`;
      printText += lineSeparator;

      items.forEach((i) => {
        const nameStr = String(i.item_name || "").padEnd(16, " ");
        const qtyStr = String(i.item_qty || 1).padEnd(6, " ");
        const lineTot = i.item_qty * (gstEnabled ? Number(i.item_taxable_price || 0) : Number(i.item_price || 0));
        const totStr = `₹${lineTot.toFixed(2)}`;
        printText += `${nameStr}${qtyStr}${totStr}\n`;
      });

      printText += lineSeparator;
      if (gstEnabled) {
        printText += `Taxable: ₹${invoice_taxable.toFixed(2)}\n`;
        printText += `Tax (CGST+SGST): ₹${invoice_tax_amt.toFixed(2)}\n`;
      }
      printText += `Subtotal: ₹${subtotal.toFixed(2)}\n`;
      if (discountAmount !== 0) printText += `Discount: -₹${discountAmount.toFixed(2)}\n`;
      if (couponDiscount !== 0) printText += `Coupon: -₹${couponDiscount.toFixed(2)}\n`;
      if (additionalCharges !== 0) printText += `Addition: +₹${additionalCharges.toFixed(2)}\n`;
      if (adjust_amount !== 0) printText += `Round Off: ₹${adjust_amount.toFixed(2)}\n`;
      printText += `GRAND TOTAL: ₹${grandTotal.toFixed(2)}\n`;
      printText += lineSeparator;
      printText += `Payment Mode: ${company.payment_mode || "-"}\n`;
      if (cash !== 0) printText += `Cash Paid: ₹${cash.toFixed(2)}\n`;
      if (online_cash !== 0) printText += `Online Paid: ₹${online_cash.toFixed(2)}\n`;
      if (bill_reference !== 0 && bill_reference !== "") {
        printText += `Online Ref: ${bill_reference}\n`;
      }
      printText += lineSeparator;
      if (footerText) printText += `${footerText}\n`;
      printText += `   ✅ Thank you for dining with us!   \n\n\n`;

      const rawBtUrl = `rawbt:?text=${encodeURIComponent(printText)}`;
      window.location.href = rawBtUrl;
    } catch (error) {
      console.error("Bluetooth Bill Print Error:", error);
      alert("Failed to trigger Bluetooth RawBT print.");
    }
  };

  const handlePrint = () => {
    const htmlContent = `
      <div style="font-family: monospace, sans-serif; padding: 10px; width: 280px; color: #000; position: relative;">
        ${
          isCancelled
            ? `<div style="
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%) rotate(-30deg);
                font-size: 42px;
                font-weight: bold;
                color: rgba(255,0,0,0.2);
                text-transform: uppercase;
                pointer-events: none;
                z-index: 0;
              ">CANCELLED</div>`
            : ""
        }
        <div style="position: relative; z-index: 1;">
		${
  showLogo
    ? `<img src="${logoUrl}" alt="Logo" style="display:block; margin:0 auto 6px; max-height:70px; max-width:100%;" />`
    : ""
}
          <h2 style="text-align: center; margin: 5px 0;">${branchDetails?.name || "Restaurant"}</h2>
          <p style="text-align: center; font-size: 12px; margin-bottom: 8px;">
            ${branchDetails?.address || ""}
          </p>

          <h3 style="text-align: center; margin: 5px 0;">Final Bill</h3>
          <p><b>Order :</b> ${transaction_number}</p>
          <p>  <b> KOT's</b>: ${displayKotString}</p>
          <p><b>Invoice Date:</b> ${
      company.invoice_date
        ? (() => {
            const d = new Date(company.invoice_date);
            const mm = String(d.getMonth() + 1).padStart(2, "0");
            const dd = String(d.getDate()).padStart(2, "0");
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
          })()
        : "-"
    } ${company.invoice_time || ""}</p>

          ${company.room ? `<p><b>Room No:</b> ${company.room}</p>` : ""}
          ${
            company.customer_name ? `<p><b>Name:</b> ${company.customer_name}</p>` : ""
          }
          ${
            company.customer_mobile ? `<p><b>Mobile:</b> ${company.customer_mobile}</p>` : ""
          }
          ${
            company.gstin_number ? `<p><b>GSTIN:</b> ${company.gstin_number}</p>` : ""
          }

          <table style="width:100%; border-collapse: collapse; margin-top: 8px; font-size: 13px;" border="1">
            <thead><tr><th>Item</th><th>Qty</th><th>Total</th></tr></thead>
            <tbody>
              ${
                items.length > 0
                  ? items.map(
                      (i) =>
                        `<tr>
                          <td style="font-size: 18px; font-weight: bold;">${i.item_name}</td>
                          <td style="font-size: 18px; font-weight: bold;text-align:center;">${i.item_qty}</td>
                          <td style="font-size: 18px; font-weight: bold;text-align:right;">₹${(
                            i.item_qty *
                            (gstEnabled ? i.item_taxable_price : i.item_price)
                          ).toFixed(2)}</td>
                        </tr>`
                    ).join("")
                  : `<tr><td colspan="3" style="text-align:center;">No items found</td></tr>`
              }
            </tbody>
          </table>

          <div style="margin-top: 8px; font-size: 13px;text-align: right;">
            ${gstEnabled ? `<p>Taxable: ₹${invoice_taxable.toFixed(2)}</p>
            <p>Tax(Cgst-2.5%,Sgst-2.5%): ₹${invoice_tax_amt.toFixed(2)}</p>` : ""}
            <p>Subtotal: ₹${subtotal.toFixed(2)}</p>
            ${discountAmount !== 0 ? `<p>Discount: -₹${discountAmount.toFixed(2)}</p>` : ""}
            ${couponDiscount !== 0 ? `<p>Coupon: -₹${couponDiscount.toFixed(2)}</p>` : ""}
            ${additionalCharges !== 0 ? `<p>Addition: +₹${additionalCharges.toFixed(2)}</p>` : ""}
            ${adjust_amount !== 0 ? `<p>Round Off: ₹${adjust_amount.toFixed(2)}</p>` : ""}
            <p><b>Grand Total: ₹${grandTotal.toFixed(2)}</b></p>
            <p>Payment Mode: ${company.payment_mode || "-"}</p>
            ${cash !== 0 ? `<p>Cash Paid: ₹${cash.toFixed(2)}</p>` : ""}
            ${online_cash !== 0 ? `<p>Online Paid: ₹${online_cash.toFixed(2)}</p>` : ""}
            ${
              bill_reference !== 0 && bill_reference !== ""
                ? `<p>Online Ref No: ${bill_reference}</p>`
                : ""
            }
          </div>
                    ${
            showQr
              ? `<div style="text-align:center; margin-top:10px;">
                   <img src="${qrUrl}" alt="QR" style="display:block; margin:0 auto; width:150px; height:150px; object-fit:contain;" />
                   <div style="font-size:11px; margin-top:4px;">Scan QR</div>
                 </div>`
              : ""
          }
          <div style="text-align: center; margin-top: 10px; font-size: 12px;">
            ✅ Thank you for dining with us!
            <br/>
            ${
              footerText
                ? `<div style="margin-top:6px; font-size:11px;">${footerText}</div>`
                : ""
            }
          </div>

          <div style="text-align: center; margin-top: 10px; font-size: 11px; border-top: 1px dashed #333; padding-top: 6px;">
            Generated on ${formatDateTime(new Date())} by ${username || "System"} (${branch || "Main"})
          </div>
        </div>
      </div>
    `;

   const printWindow = window.open("", "_blank");
printWindow.document.write(htmlContent);
printWindow.document.close();

const doPrint = () => {
  printWindow.onafterprint = () => printWindow.close();
  printWindow.focus();
  printWindow.print();
  setTimeout(() => {
    try {
      printWindow.close();
    } catch (e) {}
  }, 2000);
};

        const images = Array.from(printWindow.document.images);

    Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            })
      )
    ).then(doPrint);
  }; 

  const handleClose = () => window.close();

  if (loading) return <div className="p-6 text-center">Loading Bill Details...</div>;
  if (errorMsg)
    return (
      <div className="p-6 text-center text-red-600">
        {errorMsg}
        <div style={{ marginTop: 12, fontSize: 12, color: "#444" }}>
          Check browser console for raw API response & params.
        </div>
      </div>
    );

  // logged-in staff can reprint directly; customers with a shared link verify their mobile
  if (!isMobileVerified && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white rounded-2xl shadow-lg max-w-sm w-full p-6 border border-gray-200">
          <h2 className="text-lg font-bold text-gray-900 mb-1">
            Verify Mobile Number
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            Enter registered mobile number to view bill (Order - {transaction_number})
          </p>

          <form onSubmit={handleVerifyMobile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Registered Mobile Number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                autoFocus
                value={mobileInput}
                onChange={(e) => {
                  setMobileInput(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setMobileError("");
                }}
                placeholder="Enter 10-digit mobile number"
                className="w-full border rounded-xl px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-green-400"
                style={{
                  borderColor: mobileError ? "#dc2626" : "#d1d5db",
                }}
              />
            </div>

            {mobileError && (
              <p className="text-xs font-semibold text-red-600">
                ❌ {mobileError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-700 transition"
            >
              Verify & View Bill
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 bg-white text-black">
      <div
        style={{
          maxWidth: 480,
          margin: "0 auto",
          padding: 20,
          border: "1px solid #ddd",
          borderRadius: 8,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {isCancelled && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%) rotate(-30deg)",
              fontSize: 64,
              fontWeight: "bold",
              color: "rgba(255, 0, 0, 0.15)",
              textTransform: "uppercase",
              pointerEvents: "none",
              zIndex: 0,
              whiteSpace: "nowrap",
            }}
          >
            CANCELLED
          </div>
        )}

        <div style={{ position: "relative", zIndex: 1 }}>
		{showLogo && (
  <img
    src={logoUrl}
    alt="Logo"
    style={{ display: "block", margin: "0 auto 8px", maxHeight: 80, maxWidth: "100%", objectFit: "contain" }}
  />
)}
          <h2 style={{ textAlign: "center" }}>{branchDetails?.name || "Restaurant"}</h2>
          {branchDetails?.address && (
            <p style={{ textAlign: "center", fontSize: 12, color: "#555" }}>
              {branchDetails.address}
            </p>
          )}
          <h3 style={{ textAlign: "center", marginTop: 8 }}>
            Order - {transaction_number}
          </h3>
          
          <h3 style={{ textAlign: "center", marginTop: 8 }}>
           KOT's: {displayKotString}
          </h3>

          <p style={{ textAlign: "center", fontSize: 12, marginTop: 4 }}>
            <b>Invoice Date:</b>{" "}
            {company.invoice_date
              ? (() => {
                  const d = new Date(company.invoice_date);
                  const dd = String(d.getDate()).padStart(2, "0");
                  const mm = String(d.getMonth() + 1).padStart(2, "0");
                  const yyyy = d.getFullYear();
                  return `${dd}/${mm}/${yyyy}`;
                })()
              : "-"}{" "}
            {company.invoice_time || ""}
          </p>

          <div
            style={{
              background: "#f7f7f7",
              padding: 12,
              borderRadius: 6,
              marginTop: 12,
            }}
          >
            {company.room && <div><b>Room No:</b> {company.room}</div>}
            {company.customer_name && <div><b>Name:</b> {company.customer_name}</div>}
            {company.customer_mobile && <div><b>Mobile:</b> {company.customer_mobile}</div>}
            {company.gstin_number && <div><b>GSTIN:</b> {company.gstin_number}</div>}
          </div>

          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead style={{ background: "#eee" }}>
                <tr>
                  <th style={{ padding: 6, textAlign: "left" }}>Item</th>
                  <th style={{ padding: 6, textAlign: "center" }}>Qty</th>
                  <th style={{ padding: 6, textAlign: "right" }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ padding: 10, textAlign: "center" }}>
                      No items found
                    </td>
                  </tr>
                ) : (
                  items.map((i, idx) => (
                    <tr key={idx} style={{ borderTop: "1px solid #eee" }}>
                      <td style={{ padding: 6 }}>{i.item_name || "-"}</td>
                      <td style={{ padding: 6, textAlign: "center" }}>{i.item_qty}</td>
                      <td style={{ padding: 6, textAlign: "right" }}>
                        ₹
                        {(
                          i.item_qty *
                          (gstEnabled ? i.item_taxable_price : i.item_price)
                        ).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div style={{ textAlign: "right", marginTop: 12 }}>
            {gstEnabled && (
              <>
                <p>Taxable: ₹{invoice_taxable.toFixed(2)}</p>
                <p>Tax(Cgst-2.5%,Sgst-2.5%): ₹{invoice_tax_amt.toFixed(2)}</p>
              </>
            )}
            <div>Subtotal: ₹{subtotal.toFixed(2)}</div>
            {discountAmount !== 0 && (
              <div>Discount: -₹{discountAmount.toFixed(2)}</div>
            )}
            {couponDiscount !== 0 && (
              <div>Coupon: -₹{couponDiscount.toFixed(2)}</div>
            )}
            {additionalCharges !== 0 && (
              <p>Addition: +₹{additionalCharges.toFixed(2)}</p>
            )}
            {adjust_amount !== 0 && (
              <p>Round Off: ₹{adjust_amount.toFixed(2)}</p>
            )}
            <div style={{ fontWeight: "bold", marginTop: 6 }}>
              Grand Total: ₹{grandTotal.toFixed(2)}
            </div>
            <div style={{ marginTop: 6 }}>
              Payment Mode: {company.payment_mode || "-"}
            </div>
            {cash !== 0 && <p>Cash Paid: ₹{cash.toFixed(2)}</p>}
            {online_cash !== 0 && <p>Online Paid: ₹{online_cash.toFixed(2)}</p>}
            {bill_reference !== 0 && bill_reference !== "" && (
              <p>Online Ref No: {bill_reference}</p>
            )}
          </div>
		            {showQr && (
            <div style={{ textAlign: "center", marginTop: 16 }}>
              <img
                src={qrUrl}
                alt="QR"
                style={{ display: "block", margin: "0 auto", width: 160, height: 160, objectFit: "contain" }}
              />
              <p style={{ fontSize: 12, marginTop: 4 }}>Scan QR</p>
            </div>
          )}

          {footerText && (
            <div
              style={{
                textAlign: "center",
                marginTop: 16,
                fontSize: 12,
                color: "#555",
              }}
            >
              {footerText}
            </div>
          )}

          <div style={{ textAlign: "center", marginTop: 12 }}>
            <p style={{ fontSize: 13, fontWeight: "500" }}>
              ✅ Thank you for dining with us!
            </p>
            <p style={{ fontSize: 11, color: "#777", marginTop: 4 }}>
              Generated on {formatDateTime(new Date())} by {username || "System"} ({branch || "Main"})
            </p>
          </div>

          <div style={{ display: "flex", justifyContent: "center", marginTop: 16, gap: 8 }}>
            <button
              onClick={handlePrint}
              style={{
                backgroundColor: "#007bff",
                color: "#fff",
                padding: "6px 16px",
                borderRadius: 4,
                border: "none",
              }}
            >
              🖨 Print
            </button>

            {/* 🔵 Bluetooth Print Button (Appears if branch bluetooth_print === "1") */}
            {(branchDetails?.bluetooth_print === "1" || branchDetails?.bluetooth_print === 1) && (
              <button
                onClick={handleBluetoothPrint}
                style={{
                  backgroundColor: "#d97706",
                  color: "#fff",
                  padding: "6px 16px",
                  borderRadius: 4,
                  border: "none",
                }}
              >
                📶 Bluetooth Print
              </button>
            )}

            <button
              onClick={handleClose}
              style={{
                backgroundColor: "#555",
                color: "#fff",
                padding: "6px 16px",
                borderRadius: 4,
                border: "none",
              }}
            >
              ✖ Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BillPrint;
