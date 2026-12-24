import React, { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import {
  getActiveLoginSession,
  clearActiveLoginSession,
} from "../utils/activityLog";
import { useAuth } from "../context/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  LayoutDashboard,
  ShoppingCart,
  CreditCard,
  FileText,
  Building,
  Wallet,
  Layers,
  Boxes,
  ClipboardList,
  LogOut,
  Banknote,
  ShoppingBag,
  BadgeCheck,
  CircleCheck,
  Network,
  CookingPot,
  BaggageClaim,
  NotebookPen,
  ChartBarIncreasing,
  ScrollText,
  FileUser,
  X,
} from "lucide-react";
import { FaRegIdCard, FaCity } from "react-icons/fa";
import { IoMdArrowDropdown } from "react-icons/io";
import { MdTableRestaurant } from "react-icons/md";
import { TiGroup } from "react-icons/ti";
import { LuSoup } from "react-icons/lu";
import { TbDeviceImacCog, TbSaladFilled } from "react-icons/tb";

import MenuItem from "./MenuItem";

const API_KEY = "dzital_key";
const API_PSWD = "Hibujji@123";

function MenuGroup({ title, children }) {
  return (
    <div>
      <h3 className="text-xs uppercase tracking-widest text-orange-600 mb-3 font-semibold border-b border-gray-200 pb-2">
        {title}
      </h3>
      <div className="space-y-1 text-black font-medium">{children}</div>
    </div>
  );
}

function Layout({ children }) {
  const { username, logout, loginType, branch, clientCode } = useAuth();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState("");
  const [openDropdown, setOpenDropdown] = useState(null);
  const [ingredientSubMenu, setIngredientSubMenu] = useState(false);
  const [ingredientClicked, setIngredientClicked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileHover, setProfileHover] = useState(false);

  const toggleDropdown = (menu) => {
    setOpenDropdown(openDropdown === menu ? null : menu);
  };

  useEffect(() => {
    const fetchCompany = async () => {
      const activeClientCode = clientCode || localStorage.getItem("clientCode");
      if (!activeClientCode) return;

      try {
        const url =
          API_BASE +
          "?key=dzital_key&pswd=Hibujji@123&table=company&transac=get&client_code=" +
          activeClientCode;
        const response = await fetch(url);
        const result = await response.json();
        if (result.status === "ok" && result.data.length > 0) {
          setCompanyName(result.data[0].company_name);
        }
      } catch (err) {
        console.error("Error fetching company inside layout component:", err);
      }
    };

    fetchCompany();
  }, [clientCode]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpenDropdown(null);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLogout = async () => {
    const activeClientCode = clientCode || localStorage.getItem("clientCode") || "";
    const session = getActiveLoginSession();
    const now = new Date();
    const logoutDate = now.toISOString().slice(0, 10);
    const logoutTime = now.toTimeString().slice(0, 8);

    if (session?.logId || session?.userName || username) {
      try {
        const params = new URLSearchParams({
          key: API_KEY,
          pswd: API_PSWD,
          transac: "update_logout_details",
        });
        if (activeClientCode) params.set("client_code", activeClientCode);

        await fetch(`${API_BASE}?${params.toString()}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            log_id: session?.logId || 0,
            user_name: session?.userName || username || "",
            logout_date: logoutDate,
            logout_time: logoutTime,
            extra_hours: "00:00:00",
            logout_request_msg: "User logged out",
          }),
        });
      } catch (err) {
        console.error("Failed to update logout details:", err);
      }
    }

    clearActiveLoginSession();
    logout();
    navigate("/login");
  };

  const avatar = (username || "U").charAt(0).toUpperCase();

  const renderDesktopNav = () => {
    const navItem = (icon, text, path) => {
      const isActive = location.pathname === path;
      return (
        <a
          href={path}
          onClick={(e) => {
            e.preventDefault();
            navigate(path);
          }}
          className={
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all duration-150 cursor-pointer " +
            (isActive
              ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
              : "text-gray-900 hover:bg-gray-100 hover:text-blue-900")
          }
        >
          {icon}
          {text}
        </a>
      );
    };

    const dropBtn = (icon, text, key) => {
      const isActive = openDropdown === key;
      return (
        <button
          onClick={() => toggleDropdown(key)}
          className={
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all duration-150 " +
            (isActive
              ? "bg-blue-100 text-blue-900"
              : "text-gray-900 hover:bg-gray-100 hover:text-blue-900")
          }
        >
          {icon}
          {text}
          <IoMdArrowDropdown
            className={"text-lg transition-transform duration-200 " + (isActive ? "rotate-180" : "")}
          />
        </button>
      );
    };

    return (
      <>
        {navItem(<LayoutDashboard size={16} />, "Dashboard", "/dashboard")}

        {["1", "2", "3"].includes(loginType) && (
          <div className="relative">
            {dropBtn(<TbDeviceImacCog size={16} />, "Master Data", "master")}
            {openDropdown === "master" && (
              <div className="absolute left-0 top-full mt-2 z-50">
                <div className="bg-white text-black rounded-xl shadow-2xl border border-gray-200 p-5 min-w-[720px] grid grid-cols-3 gap-10 font-semibold">
                  <MenuGroup title="Administration">
                    {loginType === "1" && (
                      <MenuItem
                        variant="mega"
                        icon={<Building size={16} />}
                        text="Company"
                        to="/company"
                        className="text-black hover:text-blue-900"
                      />
                    )}
                    {["1", "2"].includes(loginType) && (
                      <MenuItem
                        variant="mega"
                        icon={<FaCity size={16} />}
                        text="Branches"
                        to="/branches"
                        className="text-black hover:text-blue-900"
                      />
                    )}
                    <MenuItem
                      variant="mega"
                      icon={<Wallet size={16} />}
                      text="PaymentModes"
                      to="/payment-modes"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<FaRegIdCard size={16} />}
                      text="Accounts"
                      to="/accounts"
                      className="text-black hover:text-blue-900"
                    />
                    {["1", "2"].includes(loginType) && (
                      <MenuItem
                        variant="mega"
                        icon={<TiGroup size={16} />}
                        text="Logins"
                        to="/logins"
                        className="text-black hover:text-blue-900"
                      />
                    )}
                    {["1", "2"].includes(loginType) && (
                      <MenuItem
                        variant="mega"
                        icon={<BadgeCheck size={16} />}
                        text="Discount Approvals"
                        to="/discount-approvals"
                        className="text-black hover:text-blue-900"
                      />
                    )}
                  </MenuGroup>
                  <MenuGroup title="Operations">
                    <MenuItem
                      variant="mega"
                      icon={<Network size={16} />}
                      text="Origins"
                      to="/origins"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<Layers size={16} />}
                      text="Service Types"
                      to="/service-types"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<MdTableRestaurant size={16} />}
                      text="Tables"
                      to="/tables"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<CookingPot size={16} />}
                      text="Groups"
                      to="/groups"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<TbSaladFilled size={16} />}
                      text="Items"
                      to="/items"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<Boxes size={16} />}
                      text="Products"
                      to="/products"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<NotebookPen size={16} />}
                      text="Issue Type"
                      to="/issue-type"
                      className="text-black hover:text-blue-900"
                    />
                  </MenuGroup>
                  <MenuGroup title="Ingredient Management">
                    <MenuItem
                      variant="mega"
                      icon={<ShoppingBag size={16} />}
                      text="Ingredient Purchase"
                      to="/ingredients-purchase"
                      className="text-black hover:text-blue-900"
                    />
                    <MenuItem
                      variant="mega"
                      icon={<BaggageClaim size={16} />}
                      text="Ingredient Issue"
                      to="/ingredients-issue"
                      className="text-black hover:text-blue-900"
                    />
                  </MenuGroup>
                </div>
              </div>
            )}
          </div>
        )}

        <a
          href="/orders"
          onClick={(e) => {
            e.preventDefault();
            navigate("/orders", { state: {} });
          }}
          className={
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all duration-150 cursor-pointer " +
            (location.pathname === "/orders"
              ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
              : "text-gray-900 hover:bg-gray-100 hover:text-blue-900")
          }
        >
          <ShoppingCart size={16} /> Orders
        </a>

        {navItem(<LuSoup size={16} />, "Kitchen", "/kots-by-kitchen")}
        {loginType !== "4" && navItem(<CreditCard size={16} />, "Checkout", "/checkout")}
        {navItem(<Banknote size={16} />, "Payments", "/payments")}

        <div className="relative">
          {dropBtn(<FileText size={16} />, "Reports", "reports")}
          {openDropdown === "reports" && (
            <div className="absolute left-0 top-full mt-2 z-50 bg-white border border-gray-200 rounded-xl shadow-xl py-2 min-w-[220px] font-semibold">
              {["1", "2"].includes(loginType) && (
                <a
                  href="/kots"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/kots");
                    setOpenDropdown(null);
                  }}
                  className={
                    "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer " +
                    (location.pathname === "/kots"
                      ? "bg-orange-50 text-orange-600 font-bold"
                      : "text-black hover:bg-gray-100 hover:text-blue-900")
                  }
                >
                  <span className={location.pathname === "/kots" ? "text-orange-600" : "text-blue-600"}>
                    <ClipboardList size={15} />
                  </span>
                  KOT
                </a>
              )}

              <a
                href="/sales"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/sales");
                  setOpenDropdown(null);
                }}
                className={
                  "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer " +
                  (location.pathname === "/sales"
                    ? "bg-orange-50 text-orange-600 font-bold"
                    : "text-black hover:bg-gray-100 hover:text-blue-900")
                }
              >
                <span className={location.pathname === "/sales" ? "text-orange-600" : "text-blue-600"}>
                  <ClipboardList size={15} />
                </span>
                Sales
              </a>

              {["1", "2"].includes(loginType) && (
                <>
                  <a
                    href="/reprint-report"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/reprint-report");
                      setOpenDropdown(null);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer text-black hover:bg-gray-100 hover:text-blue-900 font-semibold"
                  >
                    <span className="text-blue-600">
                      <ClipboardList size={15} />
                    </span>
                    Reprint Report
                  </a>

                  <a
                    href="/gst-report"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/gst-report");
                      setOpenDropdown(null);
                    }}
                    className={
                      "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer " +
                      (location.pathname === "/gst-report"
                        ? "bg-orange-50 text-orange-600 font-bold"
                        : "text-black hover:bg-gray-100 hover:text-blue-900 font-semibold")
                    }
                  >
                    <span className={location.pathname === "/gst-report" ? "text-orange-600" : "text-blue-600"}>
                      <FileText size={15} />
                    </span>
                    GST Report
                  </a>
                </>
              )}

              {["1", "2", "3"].includes(loginType) && (
                <div
                  className="relative"
                  onMouseEnter={() => setIngredientSubMenu(true)}
                  onMouseLeave={() => {
                    if (!ingredientClicked) setIngredientSubMenu(false);
                  }}
                >
                  <div
                    onClick={() => {
                      setIngredientClicked(true);
                      setIngredientSubMenu(!ingredientSubMenu);
                    }}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-gray-100 cursor-pointer transition-colors text-sm text-black font-semibold"
                  >
                    <span className="flex items-center gap-3">
                      <span className="text-blue-600">
                        <ChartBarIncreasing size={15} />
                      </span>
                      Ingredient Report
                    </span>
                    <IoMdArrowDropdown
                      className={
                        "text-base transition-transform text-black " + (ingredientSubMenu ? "rotate-180" : "rotate-0")
                      }
                    />
                  </div>
                  {ingredientSubMenu && (
                    <div className="bg-gray-50 border-l-2 border-orange-500 ml-4 mr-2 rounded-lg">
                      {[
                        { icon: <CircleCheck size={14} />, text: "Outstanding Report", to: "/ingredient-outstanding" },
                        { icon: <Layers size={14} />, text: "Item Wise Report", to: "/ingredient-itemwise" },
                        { icon: <NotebookPen size={14} />, text: "Ledger Report", to: "/ingredient-ledger" },
                      ].map((item) => (
                        <a
                          key={item.to}
                          href={item.to}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(item.to);
                            setOpenDropdown(null);
                            setIngredientSubMenu(false);
                            setIngredientClicked(false);
                          }}
                          className={
                            "flex items-center gap-3 px-4 py-2 text-xs transition-colors cursor-pointer rounded-lg " +
                            (location.pathname === item.to
                              ? "bg-orange-50 text-orange-600 font-bold"
                              : "text-black hover:bg-gray-100 hover:text-blue-900 font-semibold")
                          }
                        >
                          <span className={location.pathname === item.to ? "text-orange-600" : "text-blue-600"}>
                            {item.icon}
                          </span>
                          {item.text}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {["1", "2"].includes(loginType) && (
                <>
                  {[
                    { icon: <ScrollText size={15} />, text: "TimeWise Sales", to: "/time-wise-sales" },
                    { icon: <FileUser size={15} />, text: "Account Ledger", to: "/account-ledger" },
                  ].map((item) => (
                    <a
                      key={item.to}
                      href={item.to}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(item.to);
                        setOpenDropdown(null);
                      }}
                      className={
                        "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer " +
                        (location.pathname === item.to
                          ? "bg-orange-50 text-orange-600 font-bold"
                          : "text-black hover:bg-gray-100 hover:text-blue-900 font-semibold")
                      }
                    >
                      <span className={location.pathname === item.to ? "text-orange-600" : "text-blue-600"}>
                        {item.icon}
                      </span>
                      {item.text}
                    </a>
                  ))}

                  <a
                    href="/log-details-report"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/log-details-report");
                      setOpenDropdown(null);
                    }}
                    className={
                      "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer " +
                      (location.pathname === "/log-details-report"
                        ? "bg-orange-50 text-orange-600 font-bold"
                        : "text-black hover:bg-gray-100 hover:text-blue-900 font-semibold")
                    }
                  >
                    <span className={location.pathname === "/log-details-report" ? "text-orange-600" : "text-blue-600"}>
                      <ClipboardList size={15} />
                    </span>
                    Log Details Report
                  </a>
                </>
              )}
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 text-gray-900">
      <header
        ref={dropdownRef}
        className="bg-white text-gray-900 shadow-md sticky top-0 z-50 border-b border-gray-200"
      >
        <div className="flex items-center justify-between px-4 md:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-bold text-base md:text-lg tracking-wide text-blue-900 truncate max-w-[140px] md:max-w-none">
              {companyName || "Loading..."}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-1 text-sm flex-1 justify-center">
            {renderDesktopNav()}
          </nav>

          <div className="flex items-center gap-2 md:gap-3">
            <div
              className="relative"
              onMouseEnter={() => setProfileHover(true)}
              onMouseLeave={() => setProfileHover(false)}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-sm cursor-pointer border-2 border-blue-200 hover:border-orange-500 transition-colors select-none shadow-sm">
                {avatar}
              </div>

              {profileHover && (
                <div className="absolute right-0 top-full mt-2 z-50 bg-white border border-gray-200 rounded-xl shadow-xl p-3 min-w-[160px]">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-xs">
                      {avatar}
                    </div>
                    <div>
                      <p className="text-black font-bold text-xs leading-tight">{username}</p>
                      <p className="text-blue-700 text-xs font-semibold leading-tight">{branch}</p>
                    </div>
                  </div>
                  <div className="border-t border-gray-100 mt-2 pt-1">
                    <p className="text-black text-xs font-semibold">
                      {loginType === "1"
                        ? "Super Admin"
                        : loginType === "2"
                        ? "Admin"
                        : loginType === "3"
                        ? "Manager"
                        : "Staff"}
                    </p>
                  </div>
                  <div className="absolute -top-1.5 right-3 w-3 h-3 bg-white border-l border-t border-gray-200 rotate-45" />
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              title="Logout"
              className="hidden md:flex items-center gap-1.5 bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors text-white shadow-sm"
            >
              <LogOut size={15} /> Logout
            </button>

            <button
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors md:hidden text-gray-900"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="bg-white text-gray-900 flex flex-col space-y-0.5 p-3 border-t border-gray-200 md:hidden shadow-lg font-semibold">
            <MenuItem icon={<LayoutDashboard size={17} />} text="Dashboard" to="/dashboard" />

            {["1", "2", "3"].includes(loginType) && (
              <>
                <button
                  onClick={() => toggleDropdown("master")}
                  className="flex items-center justify-between w-full py-2 px-2 rounded hover:bg-gray-100 transition-colors"
                >
                  <span className="flex items-center gap-2 text-sm text-gray-900 font-bold">
                    <TbDeviceImacCog size={17} /> Master Data
                  </span>
                  <IoMdArrowDropdown
                    className={
                      "text-xl transition-transform duration-200 " + (openDropdown === "master" ? "rotate-180" : "")
                    }
                  />
                </button>
                {openDropdown === "master" && (
                  <div className="pl-4 space-y-0.5 border-l border-gray-200 ml-2 font-semibold">
                    {loginType === "1" && (
                      <MenuItem icon={<Building size={16} />} text="Company" to="/company" className="text-black" />
                    )}
                    {["1", "2"].includes(loginType) && (
                      <MenuItem icon={<FaCity size={16} />} text="Branches" to="/branches" className="text-black" />
                    )}
                    <MenuItem icon={<Wallet size={16} />} text="PaymentModes" to="/payment-modes" className="text-black" />
                    <MenuItem icon={<FaRegIdCard size={16} />} text="Accounts" to="/accounts" className="text-black" />
                    <MenuItem icon={<Network size={16} />} text="Origins" to="/origins" className="text-black" />
                    {["1", "2"].includes(loginType) && (
                      <MenuItem icon={<TiGroup size={16} />} text="Logins" to="/logins" className="text-black" />
                    )}
                    {["1", "2"].includes(loginType) && (
                      <MenuItem
                        icon={<BadgeCheck size={16} />}
                        text="Discount Approvals"
                        to="/discount-approvals"
                        className="text-black"
                      />
                    )}
                    <MenuItem icon={<Layers size={16} />} text="Service Types" to="/service-types" className="text-black" />
                    <MenuItem icon={<MdTableRestaurant size={16} />} text="Tables" to="/tables" className="text-black" />
                    <MenuItem icon={<CookingPot size={16} />} text="Groups" to="/groups" className="text-black" />
                    <MenuItem icon={<TbSaladFilled size={16} />} text="Items" to="/items" className="text-black" />
                    <MenuItem icon={<Boxes size={16} />} text="Products" to="/products" className="text-black" />
                    <MenuItem icon={<NotebookPen size={16} />} text="Issue Type" to="/issue-type" className="text-black" />
                    <MenuItem
                      icon={<ShoppingBag size={16} />}
                      text="Ingredient Purchase"
                      to="/ingredients-purchase"
                      className="text-black"
                    />
                    <MenuItem
                      icon={<BaggageClaim size={16} />}
                      text="Ingredient Issue"
                      to="/ingredients-issue"
                      className="text-black"
                    />
                  </div>
                )}
              </>
            )}

            <div
              onClick={() => {
                navigate("/orders", { state: {} });
                setMenuOpen(false);
              }}
              className={
                "flex items-center gap-2 py-2 px-2 rounded transition-colors cursor-pointer text-sm font-bold " +
                (location.pathname === "/orders"
                  ? "bg-orange-50 text-orange-600"
                  : "text-gray-900 hover:bg-gray-100")
              }
            >
              <ShoppingCart size={17} /> Orders
            </div>

            <MenuItem
              icon={<LuSoup size={17} />}
              text="Kitchen"
              to="/kots-by-kitchen"
              className="flex items-center gap-2 py-2 px-2 rounded hover:bg-gray-100 transition-colors cursor-pointer text-sm text-gray-900 font-bold"
            />
            {loginType !== "4" && (
              <MenuItem
                icon={<CreditCard size={17} />}
                text="Checkout"
                to="/checkout"
                className="flex items-center gap-2 py-2 px-2 rounded hover:bg-gray-100 transition-colors cursor-pointer text-sm text-gray-900 font-bold"
              />
            )}
            <MenuItem
              icon={<Banknote size={17} />}
              text="Payments"
              to="/payments"
              className="flex items-center gap-2 py-2 px-2 rounded hover:bg-gray-100 transition-colors cursor-pointer text-sm text-gray-900 font-bold"
            />

            <button
              onClick={() => toggleDropdown("reports")}
              className="flex items-center justify-between w-full py-2 px-2 rounded hover:bg-gray-100 transition-colors text-gray-900 font-bold"
            >
              <span className="flex items-center gap-2 text-sm">
                <FileText size={17} /> Reports
              </span>
              <IoMdArrowDropdown
                className={
                  "text-xl transition-transform duration-200 " + (openDropdown === "reports" ? "rotate-180" : "")
                }
              />
            </button>
            {openDropdown === "reports" && (
              <div className="pl-4 space-y-0.5 border-l border-gray-200 ml-2 font-semibold">
                {["1", "2"].includes(loginType) && (
                  <MenuItem icon={<ClipboardList size={16} />} text="KOT" to="/kots" className="text-black" />
                )}

                <MenuItem icon={<ClipboardList size={16} />} text="Sales" to="/sales" className="text-black" />

                {["1", "2"].includes(loginType) && (
                  <MenuItem icon={<FileText size={16} />} text="GST Report" to="/gst-report" className="text-black" />
                )}

                {["1", "2", "3"].includes(loginType) && (
                  <>
                    <button
                      onClick={() => setIngredientSubMenu(!ingredientSubMenu)}
                      className="flex items-center justify-between w-full py-2 px-2 text-sm rounded hover:bg-gray-100 text-black font-bold"
                    >
                      <span className="flex items-center gap-2">
                        <ChartBarIncreasing size={16} /> Ingredient Report
                      </span>
                      <IoMdArrowDropdown
                        className={"transition-transform text-black " + (ingredientSubMenu ? "rotate-180" : "")}
                      />
                    </button>
                    {ingredientSubMenu && (
                      <div className="pl-4 space-y-0.5 border-l border-gray-200 ml-2 font-semibold">
                        <MenuItem
                          icon={<CircleCheck size={14} />}
                          text="Outstanding Report"
                          to="/ingredient-outstanding"
                          className="text-black"
                        />
                        <MenuItem
                          icon={<Layers size={14} />}
                          text="Item Wise Report"
                          to="/ingredient-itemwise"
                          className="text-black"
                        />
                        <MenuItem
                          icon={<NotebookPen size={14} />}
                          text="Notebook Ledger"
                          to="/ingredient-ledger"
                          className="text-black"
                        />
                      </div>
                    )}
                  </>
                )}

                {["1", "2"].includes(loginType) && (
                  <>
                    <MenuItem
                      icon={<ScrollText size={16} />}
                      text="TimeWise Sales"
                      to="/time-wise-sales"
                      className="text-black"
                    />
                    <MenuItem
                      icon={<FileUser size={16} />}
                      text="Account Ledger"
                      to="/account-ledger"
                      className="text-black"
                    />
                    <MenuItem
                      icon={<ClipboardList size={16} />}
                      text="Log Details Report"
                      to="/log-details-report"
                      className="text-black"
                    />
                  </>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-gray-200 mt-1">
              <div className="flex items-center gap-2 px-2 py-2 mb-1">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-sm">
                  {avatar}
                </div>
                <div>
                  <p className="text-gray-900 text-sm font-bold leading-tight">{username}</p>
                  <p className="text-blue-700 text-xs font-semibold leading-tight">{branch}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-3 py-2 rounded-lg w-full text-sm font-semibold transition-colors text-white shadow-sm"
              >
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto p-6 bg-gray-100">{children}</main>
    </div>
  );
}

export default Layout;