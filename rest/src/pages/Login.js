import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import { QRCodeCanvas } from "qrcode.react";
import { FaCopy, FaCheck } from "react-icons/fa";
import { getRenewalStatus } from "../utils/renewal";
import RenewalNotice from "../components/RenewalNotice";
import FaceVerifyModal from "./FaceVerifyModal";

function Login() {
  const navigate = useNavigate();
  const { login, clientCode, setClientCode } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [biometricType, setBiometricType] = useState("");
  const [copied, setCopied] = useState(false);
  const qrCanvasRef = useRef(null);
  const [renewalModal, setRenewalModal] = useState({ show: false, info: null, company: null });
    const [showMenuQr, setShowMenuQr] = useState(false);

  useEffect(() => {
    setShowMenuQr(false);
    if (!clientCode) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=branches&transac=get&client_code=${encodeURIComponent(clientCode)}`
        );
        const result = await res.json();
        const branches = Array.isArray(result) ? result : result.data || [];
        const enabled = branches.some(
          (b) => String(b.status) === "1" && String(b.menu_qr_enabled ?? "1") === "1"
        );
        if (!cancelled) setShowMenuQr(enabled);
      } catch (err) {
        console.error("Menu QR status error:", err);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clientCode]);

  useEffect(() => {
	  setBiometricType("");
    if (!clientCode) {
      setCompanyName("");
      return;
    }

    const fetchCompany = async () => {
      try {
        const apiUrl = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=company&transac=get&client_code=${clientCode}`;
        const response = await fetch(apiUrl);
        const result = await response.json();

        if (result.status === "ok" && result.data.length > 0) {
          setCompanyName(result.data[0].company_name);
		            const c = result.data[0];
          setBiometricType(c.biometric_enabled === "Yes" ? c.biometric_type : "");
        } else {
          setCompanyName("");
        }
      } catch (err) {
        console.error("Error fetching company details:", err);
        setCompanyName("");
      }
    };

    const delayDebounce = setTimeout(() => {
      fetchCompany();
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [clientCode]);
    const [pendingFace, setPendingFace] = useState(null);

  const getLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ latitude: "", longitude: "" });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: String(pos.coords.latitude),
            longitude: String(pos.coords.longitude),
          }),
        () => resolve({ latitude: "", longitude: "" }),
        { timeout: 5000 }
      );
    });

const saveLoginLog = async (userId, userName, loginType = 1, loginPlace = "Web") => {
    console.log("1. saveLoginLog called:", { userId, userName, loginType, loginPlace });
    try {
      const { latitude, longitude } = await getLocation();
      console.log("2. location:", { latitude, longitude });
      const res = await fetch(
        `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=insert_log_details&client_code=${encodeURIComponent(clientCode)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: Number(userId) || 0,
            user_name: userName,
            login_type: Number(loginType) || 1,
            login_place: loginPlace,
            latitude,
            longitude,
            extra_hours: "00:00:00",
            minus_hours: "00:00:00",
            logout_request_msg: null,
          }),
        }
      );
      const text = await res.text();
      console.log("3. insert_log_details response:", res.status, text);
    } catch (err) {
      console.error("Failed to save login log:", err);
    }
  };

  const proceedAfterLogin = (company) => {
    const info = getRenewalStatus(company);
    if (["reminder", "grace", "blocked"].includes(info.state)) {
      setRenewalModal({ show: true, info, company });
    } else {
      navigate("/dashboard");
    }
  };

   const handleFaceSuccess = async () => {
    const { userId, userType, userBranch, company } = pendingFace;
    setPendingFace(null);
    await saveLoginLog(userId, username, 1, "Web (Face)");
    login(username, userType, userBranch, clientCode);
    proceedAfterLogin(company);
  };


  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const API_URL = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=check_login&client_code=${clientCode}`;

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          login_name: username,
          login_password: password,
        }),
      });

      const result = await response.json();

      if (result.status === "ok") {
        const parsed = JSON.parse(result.data);
        const userId = parsed[0].id || 0;
        const userType = parsed[0].login_type;
        const userBranch = parsed[0].branch || "";

        // fetch fresh company data to check renewal
        let company = null;
        try {
          const cr = await fetch(
            `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=company&transac=get&client_code=${clientCode}`
          );
          const cj = await cr.json();
          if (cj.status === "ok" && cj.data?.length > 0) company = cj.data[0];
        } catch (e) {
          console.error("Renewal check failed:", e);
        }

        const isFaceEnabled =
          company?.biometric_enabled === "Yes" &&
          company?.biometric_type === "Face Recognition";

        if (isFaceEnabled) {
          setPendingFace({ userId, userType, userBranch, company });
          return;
        }

        await saveLoginLog(userId, username, 1, "Web");
        login(username, userType, userBranch, clientCode);
        proceedAfterLogin(company);
      } else {
        setError("Invalid username, password, or client workspace code ❌");
      }
    } catch (err) {
      console.error("Login verification problem:", err);
      setError("Server communications failed. Please check your network.");
    } finally {
      setLoading(false);
    }
  };

  // Public self-order link for THIS client code — the :branch slot is
  // filled with clientCode (never companyName). SelfOrderByOtp only ever
  // uses this value as an opaque key for API calls; it fetches the real
  // display name itself, so nothing else needs to change.

  const getAppBasePath = () => {
    const pathname = window.location.pathname.replace(/\/+$/, "");
    const cleaned = pathname.replace(/\/(login|dashboard)$/i, "");
    return cleaned || "";
  };

  const basePath = getAppBasePath();

  const orderLink = clientCode
    ? `${window.location.origin}${basePath}/order-page/${encodeURIComponent(clientCode)}`
    : "";

  const menuLink = clientCode
    ? `${window.location.origin}${basePath}/menu/${encodeURIComponent(clientCode)}`
    : "";


  const handleCopyLink = async () => {
    if (!orderLink) return;
    try {
      await navigator.clipboard.writeText(orderLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };
  
  const menuQrRef = useRef(null);
  const [menuCopied, setMenuCopied] = useState(false);

  const handleCopyMenuLink = async () => {
    if (!menuLink) return;
    try {
      await navigator.clipboard.writeText(menuLink);
      setMenuCopied(true);
      setTimeout(() => setMenuCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const handleDownloadMenuQr = () => {
    const canvas = menuQrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `menu-qr-${clientCode}.png`;
    link.click();
  };

  const handleDownloadQr = () => {
    if (!orderLink) return;
    const canvas = qrCanvasRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `self-order-qr-${clientCode}.png`;
    link.click();
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-r from-blue-900 via-blue-800 to-orange-500 py-10">
            {renewalModal.show && (
        <RenewalNotice
          info={renewalModal.info}
          company={renewalModal.company}
          closeLabel="Continue"
          onClose={() => navigate("/dashboard")}
        />
      )}
           {pendingFace && (
        <FaceVerifyModal
          username={username}
          password={password}
          clientCode={clientCode}
          onSuccess={handleFaceSuccess}
          onCancel={() => setPendingFace(null)}
        />
      )}
<div className="bg-white rounded-2xl shadow-2xl p-8 w-96">
        <h1 className="text-3xl font-bold text-center text-blue-800 mb-6">
          {companyName || "Dzitalinfo Restaurant"}
        </h1>

        <form className="space-y-5" onSubmit={handleLogin}>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Client Code
            </label>
            <input
              type="text"
              value={clientCode}
              onChange={(e) => setClientCode(e.target.value.trim())}
              placeholder="e.g. restaurant1"
              required
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
                    {biometricType && (
            <div className="w-full text-center py-2 rounded-lg border border-orange-400 bg-orange-50 text-blue-800 font-semibold">
              {biometricType === "Thumb" ? "👍" : "🙂"} {biometricType}
            </div>
          )}
          {error && <p className="text-red-600 text-sm font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className={`w-full text-white py-2 rounded-lg font-semibold transition ${
              loading ? "bg-gray-400 cursor-not-allowed" : "bg-gradient-to-r from-blue-700 to-orange-500 hover:opacity-90"
            }`}
          >
            {loading ? "Authenticating Environment..." : "Secure Login"}
          </button>
        </form>

        {/* Customer self-order entry point: QR + download + copyable link.
            Only shown once we've resolved a companyName for this client_code,
            so the link always matches the restaurant that's currently entered. */}
        {companyName && (
          <div className="mt-6 pt-6 border-t border-gray-200 text-center">
            <p className="text-sm font-semibold text-gray-700 mb-3">
              Self Order (Scan QR)
            </p>

            <div className="flex justify-center mb-4" ref={qrCanvasRef}>
              <div className="p-3 bg-white border border-gray-200 rounded-lg">
                <QRCodeCanvas value={orderLink} size={160} />
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadQr}
              className="px-4 py-2 rounded-lg font-semibold text-sm bg-green-600 text-white hover:bg-green-700 transition mb-3"
            >
              Download QR
            </button>

            <div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="text-blue-700 hover:underline text-sm break-all inline-flex items-center gap-1.5"
                title="Click to copy link"
              >
                {orderLink}
                {copied ? (
                  <FaCheck className="text-green-600 shrink-0" />
                ) : (
                  <FaCopy className="text-gray-400 shrink-0" />
                )}
              </button>
            </div>

            <p className="text-xs text-gray-400 mt-2">
              {copied
                ? "Link copied!"
                                : "Scan or copy link to place order without login"}
            </p>
          </div>
        )}

        {companyName && showMenuQr && (
          <div className="mt-6 pt-6 border-t border-gray-200 text-center">
            <p className="text-sm font-semibold text-gray-700 mb-3">
              Menu (Scan QR)
            </p>

            <div className="flex justify-center mb-4" ref={menuQrRef}>
              <div className="p-3 bg-white border border-gray-200 rounded-lg">
                <QRCodeCanvas value={menuLink} size={160} />
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadMenuQr}
              className="px-4 py-2 rounded-lg font-semibold text-sm bg-green-600 text-white hover:bg-green-700 transition mb-3"
            >
              Download Menu QR
            </button>

            <div>
              <button
                type="button"
                onClick={handleCopyMenuLink}
                className="text-blue-700 hover:underline text-sm break-all inline-flex items-center gap-1.5"
                title="Click to copy link"
              >
                {menuLink}
                {menuCopied ? (
                  <FaCheck className="text-green-600 shrink-0" />
                ) : (
                  <FaCopy className="text-gray-400 shrink-0" />
                )}
              </button>
            </div>

            <p className="text-xs text-gray-400 mt-2">
              {menuCopied ? "Link copied!" : "Scan to view menu category wise"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Login;