import { createContext, useContext, useState, useEffect } from "react";
import { API_BASE } from "../api/config";
import { useNavigate } from "react-router-dom";
import { recordLogoutActivity } from "../utils/activityLog";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [loginType, setLoginType] = useState("");
  const [branch, setBranch] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [clientCode, setClientCode] = useState(() => {
    return localStorage.getItem("clientCode") || "";
  });

  const navigate = useNavigate();

  useEffect(() => {
    const fetchCompany = async () => {
      if (!clientCode) {
        setCompanyName("");
        return;
      }

      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=company&transac=get&client_code=${encodeURIComponent(clientCode)}`
        );
        const result = await response.json();
        if (result.status === "ok" && result.data.length > 0) {
          setCompanyName(result.data[0].company_name);
        } else {
          setCompanyName("");
        }
      } catch (err) {
        console.error("Error fetching company:", err);
      }
    };

    const delayDebounce = setTimeout(fetchCompany, 300);
    return () => clearTimeout(delayDebounce);
  }, [clientCode]);

  useEffect(() => {
    const storedAuth = localStorage.getItem("isAuthenticated");
    const storedUser = localStorage.getItem("username");
    const storedType = localStorage.getItem("loginType");
    const storedBranch = localStorage.getItem("branch");
    const storedClient = localStorage.getItem("clientCode");

    if (storedAuth === "true" && storedUser) {
      setIsAuthenticated(true);
      setUsername(storedUser);
      setLoginType(storedType || "");
      setBranch(storedBranch || "");
      if (storedClient) setClientCode(storedClient);
    }
    setIsLoading(false);
  }, []);

  const login = (user, type, branchName, verifiedClientCode) => {
    setIsAuthenticated(true);
    setUsername(user);
    setLoginType(type);
    setBranch(branchName || "");
    setClientCode(verifiedClientCode);

    localStorage.setItem("isAuthenticated", "true");
    localStorage.setItem("username", user);
    localStorage.setItem("loginType", type);
    localStorage.setItem("branch", branchName || "");
    localStorage.setItem("clientCode", verifiedClientCode);
  };

  const logout = () => {
    // Save logout time before the values are cleared
    recordLogoutActivity({
      apiBase: API_BASE,
      apiKey: "dzital_key",
      apiPswd: "Hibujji@123",
      clientCode,
      userName: username,
    });

    setIsAuthenticated(false);
    setUsername("");
    setLoginType("");
    setBranch("");
    setClientCode("");
    setCompanyName("");

    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("username");
    localStorage.removeItem("loginType");
    localStorage.removeItem("branch");
    localStorage.removeItem("clientCode");

    navigate("/");
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        username,
        loginType,
        branch,
        clientCode,
        setClientCode,
        login,
        logout,
        companyName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
