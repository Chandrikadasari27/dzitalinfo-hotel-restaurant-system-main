import { useState, useEffect } from "react";
import { API_BASE } from "../api/config";

export default function OtpGate({ clientCode, onVerified }) {
  const [customerName, setCustomerName] = useState("");
  const [nameError, setNameError] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  // Resend OTP countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const isValidMobile = (val) => /^[6-9]\d{9}$/.test(val.trim());

    const handleSendOtp = async () => {
      setOtpError("");
      if (customerName.trim().length < 2) {
        setNameError("Enter your name");
        return;
      }
      setNameError("");
      if (!isValidMobile(mobileNumber)) {
        setMobileError("Enter a valid 10-digit mobile number");
        return;
      }
    setMobileError("");
    setOtpLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=send_otp&mobile=${mobileNumber.trim()}&client_code=${clientCode}&module=rest`
      );
      const data = await res.json();
      if (data.status === "sent") {
        setOtpSent(true);
        setResendIn(30);
        if (data.dev_otp) alert("DEV OTP: " + data.dev_otp); // remove in production
      } else {
        setOtpSent(true);
        setResendIn(0);
        setOtpError(data.message || "Could not send OTP. Enter OTP if you have it.");
      }
    } catch {
      setOtpSent(true);
      setResendIn(0);
      setOtpError("Network error. Enter OTP if you have it.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleChangeMobile = () => {
    setOtpSent(false);
    setOtp("");
    setOtpError("");
  };

  const handleVerifyOtp = async () => {
    setOtpLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=verify_otp&mobile=${mobileNumber.trim()}&otp=${otp}&client_code=${clientCode}&module=rest`
      );
      const raw = await res.text();
      let data = null;
      try {
        data = JSON.parse(raw);
      } catch {
        setOtpError(raw.trim().slice(0, 140) || "Invalid server response.");
        return;
      }
      if (data.status === "verified") {
        onVerified({
          name: customerName.trim(),
          mobile: mobileNumber.trim(),
          token: data.token,
        });
      } else {
        setOtpError(data.message || "Invalid OTP");
      }
    } catch {
      setOtpError("Network error. Try again.");
    } finally {
      setOtpLoading(false);
    }
  };

  return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 p-6 rounded-2xl w-80 shadow-2xl">
            <h2 className="text-xl font-extrabold text-center mb-4 text-blue-900">
              {otpSent ? "Enter OTP" : "Enter Your Details"}
            </h2>

            {!otpSent ? (
              <>
                {/* 1. NAME FIRST */}
                <input
                  type="text"
                  value={customerName}
                  maxLength={50}
                  autoFocus
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (nameError) setNameError("");
                  }}
                  placeholder="Your name"
                  className="w-full p-2.5 mb-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 text-center focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />
                {nameError && (
                  <p className="text-red-500 text-sm text-center mb-2">{nameError}</p>
                )}

                {/* 2. THEN MOBILE */}
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) =>
                    setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !otpLoading) {
                      e.preventDefault();
                      handleSendOtp();
                    }
                  }}
                  placeholder="10-digit mobile number"
                  className="w-full p-2.5 mb-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />
                {mobileError && (
                  <p className="text-red-500 text-sm text-center mb-2">{mobileError}</p>
                )}

                {/* 3. SEND OTP */}
                <button
                  onClick={handleSendOtp}
                  disabled={otpLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2.5 rounded-xl font-extrabold transition cursor-pointer"
                >
                  {otpLoading ? "Sending..." : "Send OTP"}
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-gray-500 text-center mb-3">
                  OTP sent to {mobileNumber}{" "}
                  <button
                    onClick={handleChangeMobile}
                    className="text-blue-600 underline ml-1 cursor-pointer"
                  >
                    Change
                  </button>
                </p>

               <input
                  type="tel"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  onKeyDown={(e) => {                                          // NEW
                    if (e.key === "Enter" && !otpLoading && otp.length >= 4) { // NEW
                      e.preventDefault();                                      // NEW
                      handleVerifyOtp();                                       // NEW
                    }                                                          // NEW
                  }}                                                           // NEW
                  autoFocus                                                    // NEW (optional)
                  placeholder="Enter OTP"
                  className="w-full p-2.5 mb-2 rounded-lg bg-gray-50 text-gray-900 border border-gray-300 text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-300"
                />

                {otpError && (
                  <p className="text-red-500 text-sm text-center mb-2">{otpError}</p>
                )}

                <button
                  onClick={handleVerifyOtp}
                  disabled={otpLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2.5 rounded-xl font-extrabold transition cursor-pointer"
                >
                  {otpLoading ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  disabled={resendIn > 0 || otpLoading}
                  onClick={handleSendOtp}
                  className="w-full text-xs text-blue-600 underline mt-3 disabled:text-gray-400"
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
                </button>
              </>
            )}
          </div>
        </div>
  );
}
