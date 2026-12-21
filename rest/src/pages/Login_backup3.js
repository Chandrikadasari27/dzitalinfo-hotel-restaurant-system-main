import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState, useEffect } from "react";
import { API_BASE } from "../api/config";

function Login() {
  const navigate = useNavigate();
  const { login, clientCode, setClientCode } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("");

  useEffect(() => {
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
        } else {
          setCompanyName("");
        }
      } catch (err) {
        console.error("Error fetching company details:", err);
      }
    };

    const delayDebounce = setTimeout(() => {
      fetchCompany();
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [clientCode]);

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
        const userType = parsed[0].login_type;
        const userBranch = parsed[0].branch || "";
        
        // Commits to state provider cleanly
        login(username, userType, userBranch, clientCode);
        navigate("/dashboard");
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

  return (
    <div className="flex items-center justify-center h-screen bg-gradient-to-r from-blue-900 via-blue-800 to-orange-500">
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
      </div>
    </div>
  );
}

export default Login;