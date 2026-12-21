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
  Store,
  FileText,
  Users,
  Building,
  Wallet,
  Layers,
  Package,
  Boxes,
  Table,
  ClipboardList,
  ShoppingBag,
  LogOut,
  Utensils, // ✅ Kitchen icon
} from "lucide-react";
import MenuItem from "./MenuItem";

function Layout({ children }) {
  const { username, logout, loginType, branch } = useAuth(); // ✅ get branch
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
      ["/logins", "/company", "/branches", "/payment-modes", "/accounts", "/courses","/groups", "/items", "/products", "/tables"].some(
        (p) => path.startsWith(p)
      )
    )
      setOpenMenu("master");
    else if (["/purchase", "/issue"].some((p) => path.startsWith(p))) setOpenMenu("store");
    else if (
      [
        "/kots",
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

          {loginType === "5" ? (
            <>
              {/* ✅ Only Kitchen for loginType 5 */}
              <MenuItem
                icon={<Utensils size={18} />}
                text="Kitchen"
                to="/kots-by-kitchen"
                collapsed={collapsed}
              />
            </>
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
          ) : loginType === "3" ? (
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
                icon={<Table size={18} />}
                text="Day Sale"
                to="/daysale"
                collapsed={collapsed}
              />
              <MenuItem
                icon={<CreditCard size={18} />}
                text="Payments"
                to="/payments"
                collapsed={collapsed}
              />
            </>
          ) : (
            <>
              {/* Master Data */}
              <div>
                <button
                  onClick={() => toggleMenu("master")}
                  className="w-full flex items-center justify-between px-4 py-2 rounded hover:bg-gray-800"
                >
                  <span className="flex items-center gap-3">
                    <Database size={18} /> {!collapsed && "Master Data"}
                  </span>
                  {!collapsed && <span>{openMenu === "master" ? "▲" : "▼"}</span>}
                </button>
                {openMenu === "master" && !collapsed && (
                  <div className="ml-6 mt-1 space-y-1">
                    {loginType === "1" && (
                      <MenuItem icon={<Building size={16} />} text="Company" to="/company" />
                    )}
					{/* ✅ Branches visible only to loginType 1 */}
                    {loginType === "1" && (
                      <MenuItem icon={<Building size={16} />} text="Branches" to="/branches" />
                    )}
					<MenuItem icon={<Layers size={16} />} text="Courses" to="/courses" />
					<MenuItem icon={<Wallet size={16} />} text="PaymentModes" to="/payment-modes" />
                    {loginType === "1" && (
                      <MenuItem icon={<Users size={16} />} text="Logins" to="/logins" />
                    )}
                    <MenuItem icon={<ClipboardList size={16} />} text="Accounts" to="/accounts" />
                    <MenuItem icon={<Layers size={16} />} text="Groups" to="/groups" />
                    <MenuItem icon={<Package size={16} />} text="Items" to="/items" />
                    <MenuItem icon={<Boxes size={16} />} text="Products" to="/products" />
                    <MenuItem icon={<Table size={16} />} text="Tables" to="/tables" />
                  </div>
                )}
              </div>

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
                icon={<Table size={18} />}
                text="Day Sale"
                to="/daysale"
                collapsed={collapsed}
              />

              {/* Store */}
              <div>
                <button
                  onClick={() => toggleMenu("store")}
                  className="w-full flex items-center justify-between px-4 py-2 rounded hover:bg-gray-800"
                >
                  <span className="flex items-center gap-3">
                    <Store size={18} /> {!collapsed && "Store"}
                  </span>
                  {!collapsed && <span>{openMenu === "store" ? "▲" : "▼"}</span>}
                </button>
                {openMenu === "store" && !collapsed && (
                  <div className="ml-6 mt-1 space-y-1">
                    <MenuItem icon={<ShoppingBag size={16} />} text="Purchase" to="/purchase" />
                    <MenuItem icon={<ClipboardList size={16} />} text="Issue" to="/issue" />
                  </div>
                )}
              </div>

              <MenuItem
                icon={<CreditCard size={18} />}
                text="Payments"
                to="/payments"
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
                  {!collapsed && <span>{openMenu === "reports" ? "▲" : "▼"}</span>}
                </button>
                {openMenu === "reports" && !collapsed && (
                  <div className="ml-6 mt-1 space-y-1">
                    <MenuItem icon={<ClipboardList size={16} />} text="Kot" to="/kots" />
                    <MenuItem icon={<Table size={16} />} text="Tables" to="/reports-tables" />
                    <MenuItem icon={<Layers size={16} />} text="Groups" to="/reports-groups" />
                    <MenuItem icon={<Package size={16} />} text="Items" to="/reports-items" />
                    <MenuItem icon={<ShoppingBag size={16} />} text="Purchases" to="/reports-purchases" />
                    <MenuItem icon={<ClipboardList size={16} />} text="Issues" to="/reports-issues" />
                    <MenuItem icon={<Wallet size={16} />} text="Ledger" to="/ledger" />
                    <MenuItem icon={<CreditCard size={16} />} text="PaymentModes" to="/reports-paymentmodes" />
                    <MenuItem icon={<Wallet size={16} />} text="Outstanding" to="/outstanding" />
                    <MenuItem icon={<FileText size={16} />} text="Profit & Loss" to="/profit-loss" />
                    <MenuItem icon={<Users size={16} />} text="User Wise" to="/userwise" />
                    <MenuItem icon={<Users size={16} />} text="Waiter Wise" to="/waiterwise" />
                    <MenuItem icon={<ClipboardList size={16} />} text="Attendance" to="/attendance" />
                  </div>
                )}
              </div>
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-gray-800">
          {!collapsed && <p className="mb-2">Hello, {username} ({branch})</p>}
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
