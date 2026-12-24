import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import { QRCodeCanvas } from "qrcode.react";
import { FaCopy, FaCheck } from "react-icons/fa";
import { getRenewalStatus } from "../utils/renewal";
import RenewalNotice from "../components/RenewalNotice";
import FaceVerifyModal from "./FaceVerifyModal";
import { recordLoginActivity } from "../utils/activityLog";

const API_KEY = "dzital_key";
const API_PSWD = "Hibujji@123";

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
  const [renewalModal, setRenewalModal] = useState({ show: false, info: null, company: null });
  const [showMenuQr, setShowMenuQr] = useState(false);
  const [pendingFace, setPendingFace] = useState(null);
  const [menuCopied, setMenuCopied] = useState(false);

  const qrCanvasRef = useRef(null);
  const menuQrRef = useRef(null);

  useEffect(() => {
    setShowMenuQr(false);
    if (!clientCode) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}?key=${encodeURIComponent(API_KEY)}&pswd=${encodeURIComponent(API_PSWD)}&table=branches&transac=get&client_code=${encodeURIComponent(clientCode)}`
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
        const apiUrl = `${API_BASE}?key=${encodeURIComponent(API_KEY)}&pswd=${encodeURIComponent(API_PSWD)}&table=company&transac=get&client_code=${encodeURIComponent(clientCode)}`;
        const response = await fetch(apiUrl);
        const result = await response.json();

        if (result.status === "ok" && result.data.length > 0) {
          const c = result.data[0];
          setCompanyName(c.company_name);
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

  const proceedAfterLogin = (company) => {
    const info = getRenewalStatus(company);
    if (["reminder", "grace", "blocked"].includes(info.state)) {
      setRenewalModal({ show: true, info, company });
    } else {
      navigate("/dashboard");
    }
  };

  const completeLoginSession = async (userInfo, companyData) => {
    const { userId = 0, userName, userType, userBranch } = userInfo;
    login(userName, userType, userBranch, clientCode);

    try {
      const apiUrl = `${API_BASE}?client_code=${encodeURIComponent(clientCode)}`;
      await recordLoginActivity({
        apiUrl,
        apiKey: API_KEY,
        apiPswd: API_PSWD,
        user: {
          id: userId,
          login_name: userName,
          login_type: userType,
          branch: userBranch,
        },
      });
    } catch (err) {
      console.error("Failed to record login activity:", err);
    }

    proceedAfterLogin(companyData);
  };

  const handleFaceSuccess = async () => {
    if (!pendingFace) return;
    const { userId, userName, userType, userBranch, company } = pendingFace;
    setPendingFace(null);
    await completeLoginSession({ userId, userName, userType, userBranch }, company);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const loginUrl = `${API_BASE}?key=${encodeURIComponent(API_KEY)}&pswd=${encodeURIComponent(API_PSWD)}&transac=check_login&client_code=${encodeURIComponent(clientCode)}`;

    try {
      const response = await fetch(loginUrl, {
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
        const userRow = parsed[0] || {};
        const userId = userRow.id ?? 0;
        const userType = userRow.login_type;
        const userBranch = userRow.branch || "";

        // fetch fresh company data to check renewal
        let company = null;
        try {
          const cr = await fetch(
            `${API_BASE}?key=${encodeURIComponent(API_KEY)}&pswd=${encodeURIComponent(API_PSWD)}&table=company&transac=get&client_code=${encodeURIComponent(clientCode)}`
          );
          const cj = await cr.json();
          if (cj.status === "ok" && cj.data?.length > 0) company = cj.data[0];
        } catch (err) {
          console.error("Renewal check failed:", err);
        }

        const isFaceEnabled =
          company?.biometric_enabled === "Yes" &&
          company?.biometric_type === "Face Recognition";

        if (isFaceEnabled) {
          setPendingFace({ userId, userName: username, userType, userBranch, company });
          return;
        }

        await completeLoginSession(
          { userId, userName: username, userType, userBranch },
          company
        );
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