// Receipt.jsx
import React, { useEffect, useState, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { API_BASE } from "../api/config";
import { useAuth } from "../context/AuthContext"; // ✅ get branch & username

function Receipt() {
  const { transaction_number } = useParams();
  const [searchParams] = useSearchParams();
  const clientCode = searchParams.get("client_code") || "";
  const cc = clientCode ? `&client_code=${encodeURIComponent(clientCode)}` : "";
  const { username, branch } = useAuth();
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [footerText, setFooterText] = useState("");
  const [branchDetails, setBranchDetails] = useState(null);
  const [mobileInput, setMobileInput] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [isMobileVerified, setIsMobileVerified] = useState(false);
  const receiptRef = useRef();

  const normalizeMobile = (num) =>
    String(num || "").replace(/\D/g, "").slice(-10);

  const handleVerifyMobile = (e) => {
    e.preventDefault();
    const regMobile = normalizeMobile(payment?.customer_mobile);
    const enteredMobile = normalizeMobile(mobileInput);

    if (!regMobile || regMobile.length !== 10) {
      setMobileError("Registered mobile number not found for this payment.");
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
  

  // ✅ Format for footer datetime
  const formatDateTime = (date) => {
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    const hh = String(date.getHours()).padStart(2, "0");
    const mi = String(date.getMinutes()).padStart(2, "0");
    const ss = String(date.getSeconds()).padStart(2, "0");
    return `${dd}-${mm}-${yyyy} ${hh}:${mi}:${ss}`;
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  // ✅ Fetch Payment Details
  useEffect(() => {
    const fetchPayment = async () => {
      setLoading(true);
      try {
        const res = await fetch(
            `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=payments&condition=get_payments_by_transaction_number&transaction_number=${transaction_number}${cc}`
          );
        const data = await res.json();
        if (data && data.length > 0) {
          setPayment(data[0]);
        } else {
          setError("Payment not found.");
        }
      } catch (err) {
        console.error(err);
        setError("Error fetching payment.");
      } finally {
        setLoading(false);
      }
    };
    fetchPayment();
    }, [transaction_number, cc]);

  // ✅ Fetch Company Footer Data
  useEffect(() => {
    fetch(`${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=company${cc}`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.status === "ok" && data?.data?.length > 0) {
          setFooterText(data.data[0].terms_and_conditions || "");
        }
      })
      .catch((err) => console.error("❌ Error fetching company footer:", err));
  }, []);

  // ✅ Fetch Branch Details (uses the payment's own branch)
  useEffect(() => {
    if (!payment?.branch) return;
    fetch(
      `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=get&table=branches&condition=get_branch_det&branch=${encodeURIComponent(payment.branch)}${cc}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setBranchDetails(data[0]);
        }
      })
      .catch((err) => console.error("Error fetching branch details:", err));
  }, [payment]);

  const handlePrint = () => {
    if (!receiptRef.current) return;

    const mediaQueryList = window.matchMedia("print");
    const afterPrintHandler = () => {
      setTimeout(() => window.close(), 1000);
    };

    mediaQueryList.addEventListener("change", (e) => {
      if (!e.matches) {
        afterPrintHandler();
      }
    });

    window.print();

    // Fallback
    setTimeout(() => {
      window.close();
    }, 5000);
  };

  if (loading) {
    return <div className="p-6 text-center">Loading receipt...</div>;
  }

  if (error) {
    return <div className="p-6 text-center text-red-600">{error}</div>;
  }

  if (!isMobileVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white rounded-2xl shadow-lg max-w-sm w-full p-6 border border-gray-200">
          <h2 className="text-lg font-bold text-gray-900 mb-1">
            Verify Mobile Number
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            Enter registered mobile number to view payment receipt (
            {payment?.transaction_number})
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
              Verify & View Payment
            </button>
          </form>
        </div>
      </div>
    );
  }

  const voucherType =
    payment.payment_mode_type === "debit"
      ? "PAYMENT VOUCHER"
      : "RECEIPT VOUCHER";

  return (
    <div className="receipt p-2 relative" ref={receiptRef}>
      {/* ✅ Cancelled Watermark */}
      {payment.cancel_status === 1 || payment.cancel_status === "1" ? (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none select-none"
          style={{
            opacity: 0.15,
            transform: "rotate(-30deg)",
            fontSize: "80px",
            fontWeight: "bold",
            color: "red",
            zIndex: 0,
          }}
        >
          CANCELLED
        </div>
      ) : null}

      <div style={{ position: "relative", zIndex: 1 }}>
        {/* ✅ Branch Header */}
        <h2
          style={{
            textAlign: "center",
            fontSize: "18px",
            margin: "5px 0",
          }}
        >
          {branchDetails?.name || "Restaurant"}
        </h2>
        <p
          style={{
            textAlign: "center",
            fontSize: "16px",
            marginBottom: "8px",
          }}
        >
          {branchDetails?.address || ""}
        </p>

        {/* ✅ Voucher Type */}
        <h3
          style={{
            textAlign: "center",
            fontWeight: "bold",
            marginBottom: "5px",
          }}
        >
          {voucherType}
        </h3>

        <div className="border-b mb-2">
          <div>
            <strong>Transaction:</strong> {payment.transaction_number}
          </div>
          <div>
            <strong>Date:</strong>{" "}
            {formatDate(payment.invoice_date)} {payment.invoice_time}
          </div>
          <div>
            <strong>Customer:</strong> {payment.customer_name} (
            {payment.billing_adress},{payment.customer_mobile})
          </div>
        </div>

        <div className="border-b mb-2">
          <div>
            <strong>Payment Mode:</strong> {payment.payment_mode}
          </div>
          {payment.cash && (
            <div>
              <strong>Cash:</strong> ₹{payment.cash}
            </div>
          )}
          {payment.online_cash && (
            <div>
              <strong>Online:</strong> ₹{payment.online_cash}
            </div>
          )}
          <div>
            <strong>Paid Amount:</strong> ₹{payment.paid_amount}
          </div>
          {payment.remark && (
            <div>
              <strong>Remark:</strong>{" "}
              {payment.cancel_status === 1 || payment.cancel_status === "1"
                ? `Cancelled: ${payment.remark}`
                : payment.remark}
            </div>
          )}
        </div>

        {/* ✅ Footer */}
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
        <p style={{ fontSize: 11, color: "#777", marginTop: 4 }}>
          Generated on {formatDateTime(new Date())}
          {username ? ` by ${username} (${branch})` : ""}
        </p>
        </div>

        {/* ✅ Hide Print Button for cancelled receipts */}
        {payment.cancel_status !== 1 && payment.cancel_status !== "1" && (
          <div className="mt-2">
            <button
              onClick={handlePrint}
              className="w-full bg-blue-600 text-white py-1 rounded-lg hover:bg-blue-700 text-sm"
            >
              PRINT {voucherType}
            </button>
          </div>
        )}
      </div>

      {/* ✅ Print styles for thermal printer */}
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
              margin: 0;
              padding: 0;
            }
            .receipt, .receipt * {
              visibility: visible;
            }
            .receipt {
              position: absolute;
              left: 0;
              top: 0;
              width: 80mm;
              font-family: monospace;
              font-size: 12px;
              padding: 2mm;
              color: #000;
            }
            button {
              display: none;
            }
            .border-b {
              border-bottom: 1px dashed #000;
              margin-bottom: 2mm;
              padding-bottom: 1mm;
            }
            .cancelled-watermark {
              position: absolute;
              top: 50%;
              left: 50%;
              transform: translate(-50%, -50%) rotate(-30deg);
              font-size: 80px;
              font-weight: bold;
              color: red;
              opacity: 0.15;
              text-align: center;
              z-index: 0;
            }
          }
        `}
      </style>
    </div>
  );
}

export default Receipt;
