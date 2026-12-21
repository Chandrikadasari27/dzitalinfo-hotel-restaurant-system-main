import { useState, useEffect } from "react";
import { API_BASE } from "../api/config";
import { useAuth } from "../context/AuthContext";
import { useLocation } from "react-router-dom";
import {
  Menu,
  LayoutDashboard,
  Database,
  ShoppingCart,
  CreditCard,
  FileText,
  Users,
  Building,
  Wallet,
  Layers,
  Package,
  Boxes,
  Table,
  ClipboardList,
  LogOut,
  Utensils,
} from "lucide-react";
import MenuItem from "./MenuItem";

function Layout({ children }) {
  const { username, logout, loginType, branch } = useAuth();
  const location = useLocation();
  const [openMenu, setOpenMenu] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [companyName, setCompanyName] = useState("");

  const toggleMenu = (menu) => setOpenMenu(openMenu === menu ? null : menu);

  // Fetch company name
  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const response = await fetch(
          `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=company&transac=get`
        );
        const result = await response.json();
        if (result.status === "ok" && result.data.length > 0) {
          setCompanyName(result.data[0].company_name);
        }
      } catch (err) {
        console.error("Error fetching company:", err);
      }
    };
    fetchCompany();
  }, []);

  // Auto collapse
  useEffect(() => {
    const handleResize = () => {
      setCollapsed(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Auto-open menus
  useEffect(() => {
    const path = location.pathname;
    if (
      [
        "/logins",
        "/company",
        "/branches",
        "/payment-modes",
        "/accounts",
        "/origins",
        "/groups",
        "/items",
        "/products",
        "/tables",
      ].some((p) => path.startsWith(p))
    )
      setOpenMenu("master");
    else if (["/purchase", "/issue"].some((p) => path.startsWith(p)))
      setOpenMenu("store");
    else if (
      [
        "/kots",
        "/sales",
        "/reports-tables",
        "/reports-groups",
        "/reports-items",
        "/reports-purchases",
        "/reports-issues",
        "/ledger",
        "/reports-paymentmodes",
        "/outstanding",
        "/profit-loss",
        "/userwise",
        "/waiterwise",
        "/attendance",
      ].some((p) => path.startsWith(p))
    )
      setOpenMenu("reports");
  }, [location.pathname]);

  return (
    <div className="flex h-screen bg-gradient-to-b from-blue-900 to-black text-white">
      {/* Sidebar */}
      <div
        className={`${
          collapsed ? "w-20" : "w-64"
        } bg-gradient-to-b from-blue-900 to-black text-white flex flex-col transition-all duration-300`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-800">
          {!collapsed && (
            <span className="text-xl font-bold">
              {companyName || "Loading..."}
            </span>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-2 rounded hover:bg-gray-800"
          >
            <Menu size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-2">
          {/* Always show Dashboard */}
          <MenuItem
            icon={<LayoutDashboard size={18} />}
            text="Dashboard"
            to="/dashboard"
            collapsed={collapsed}
          />

          {/* ✅ Master Data for loginType 1, 2, and 3 */}
          {["1", "2", "3"].includes(loginType) && (
            <div>
              <button
                onClick={() => toggleMenu("master")}
                className="w-full flex items-center justify-between px-4 py-2 rounded hover:bg-gray-800"
              >
                <span className="flex items-center gap-3">
                  <Database size={18} /> {!collapsed && "Master Data"}
                </span>
                {!collapsed && (
                  <span>{openMenu === "master" ? "▲" : "▼"}</span>
                )}
              </button>

              {openMenu === "master" && !collapsed && (
                <div className="ml-6 mt-1 space-y-1">
                  {/* ✅ Only for Admin (1) */}
                  {loginType === "1" && (
                    <MenuItem
                      icon={<Building size={16} />}
                      text="Company"
                      to="/company"
                    />
                  )}

                  {/* ✅ Only for Admin (1) */}
                  {loginType === "1" && (
                    <MenuItem
                      icon={<Building size={16} />}
                      text="Branches"
                      to="/branches"
                    />
                  )}

                  {/* ✅ Payment Modes & Accounts visible only for 1 & 2 */}
                  {["1", "2"].includes(loginType) && (
                    <>
                      <MenuItem
                        icon={<Wallet size={16} />}
                        text="PaymentModes"
                        to="/payment-modes"
                      />
                      <MenuItem
                        icon={<ClipboardList size={16} />}
                        text="Accounts"
                        to="/accounts"
                      />
                    </>
                  )}

                  <MenuItem
                    icon={<Layers size={16} />}
                    text="Origins"
                    to="/origins"
                  />

                  {/* ✅ Logins visible only to Admin */}
                  {loginType === "1" && (
                    <MenuItem
                      icon={<Users size={16} />}
                      text="Logins"
                      to="/logins"
                    />
                  )}

                  {/* ✅ Show Groups, Items, Products, Tables for 1, 2, 3 */}
                  <>
                    <MenuItem
                      icon={<Layers size={16} />}
                      text="Groups"
                      to="/groups"
                    />
                    <MenuItem
                      icon={<Package size={16} />}
                      text="Items"
                      to="/items"
                    />
                    <MenuItem
                      icon={<Table size={16} />}
                      text="Tables"
                      to="/tables"
                    />
					<MenuItem
                      icon={<Boxes size={16} />}
                      text="Products"
                      to="/products"
                    />
                  </>
                </div>
              )}
            </div>
          )}

          {/* Role-based Menus */}
          {loginType === "5" ? (
            <MenuItem
              icon={<Utensils size={18} />}
              text="Kitchen"
              to="/kots-by-kitchen"
              collapsed={collapsed}
            />
          ) : loginType === "4" ? (
            <>
              <MenuItem
                icon={<ShoppingCart size={18} />}
                text="Orders"
                to="/orders"
                collapsed={collapsed}
              />
              <MenuItem
                icon={<Utensils size={18} />}
                text="Kitchen"
                to="/kots-by-kitchen"
                collapsed={collapsed}
              />
            </>
          ) : (
            <>
              <MenuItem
                icon={<ShoppingCart size={18} />}
                text="Orders"
                to="/orders"
                collapsed={collapsed}
              />
              <MenuItem
                icon={<Utensils size={18} />}
                text="Kitchen"
                to="/kots-by-kitchen"
                collapsed={collapsed}
              />
              <MenuItem
                icon={<CreditCard size={18} />}
                text="Checkout"
                to="/checkout"
                collapsed={collapsed}
              />
              <MenuItem
                icon={<Building size={18} />}
                text="Day Kot's"
                to="/daykots"
                collapsed={collapsed}
              />
              <MenuItem
                icon={<Table size={18} />}
                text="Day Sale"
                to="/daysale"
                collapsed={collapsed}
              />

              {/* Reports */}
              <div>
                <button
                  onClick={() => toggleMenu("reports")}
                  className="w-full flex items-center justify-between px-4 py-2 rounded hover:bg-gray-800"
                >
                  <span className="flex items-center gap-3">
                    <FileText size={18} /> {!collapsed && "Reports"}
                  </span>
                  {!collapsed && (
                    <span>{openMenu === "reports" ? "▲" : "▼"}</span>
                  )}
                </button>

                {openMenu === "reports" && !collapsed && (
                  <div className="ml-6 mt-1 space-y-1">
                    <MenuItem
                      icon={<ClipboardList size={16} />}
                      text="Kot"
                      to="/kots"
                    />
                    <MenuItem
                      icon={<ClipboardList size={16} />}
                      text="Sales"
                      to="/sales"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-gray-800">
          {!collapsed && (
            <p className="mb-2">
              Hello, {username} ({branch})
            </p>
          )}
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 bg-red-600 px-4 py-2 rounded hover:bg-red-700"
          >
            <LogOut size={18} /> {!collapsed && "Logout"}
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 p-6 overflow-y-auto">{children}</div>
    </div>
  );
}

export default Layout;
