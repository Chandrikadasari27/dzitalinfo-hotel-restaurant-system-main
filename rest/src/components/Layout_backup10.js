import { useState, useEffect, useRef } from "react";
import { API_BASE } from "../api/config";
import { useAuth } from "../context/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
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
  Boxes,
  Table,
  ClipboardList,
  LogOut,
  Utensils,
  Banknote,
  ShoppingBag,
  BadgeCheck,
  CircleCheck,
  Network,
  MapPinned,
  CookingPot,
  BaggageClaim,
  NotebookPen,
  ChartBarIncreasing,
  ScrollText,
  FileUser,
  UserCircle2,
  X,
} from "lucide-react";
import { FaCarrot, FaRegIdCard, FaCity } from "react-icons/fa";
import { IoMdArrowDropdown } from "react-icons/io";
import { MdTableRestaurant } from "react-icons/md";
import { TiGroup } from "react-icons/ti";
import { LuSoup } from "react-icons/lu";
import { TbDeviceImacCog, TbSaladFilled } from "react-icons/tb";

import MenuItem from "./MenuItem";

function MenuGroup({ title, children }) {
  return (
    <div>
      <h3 className="text-xs uppercase tracking-widest text-orange-400 mb-3 font-semibold border-b border-blue-600/40 pb-2">
        {title}
      </h3>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Layout({ children }) {
  const { username, logout, loginType, branch, clientCode } = useAuth();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const profileRef = useRef(null);
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState("");
  const [openDropdown, setOpenDropdown] = useState(null);
  const [ingredientSubMenu, setIngredientSubMenu] = useState(false);
  const [ingredientClicked, setIngredientClicked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileHover, setProfileHover] = useState(false);

  const toggleDropdown = (menu) =>
    setOpenDropdown(openDropdown === menu ? null : menu);

  // 🏢 FAIL-SAFE FETCH SYSTEM FOR COMPANY NAME
  useEffect(() => {
    const fetchCompany = async () => {
      const activeClientCode = clientCode || localStorage.getItem("clientCode");
      
      if (!activeClientCode) {
        console.warn("Layout: No client code discovered in state or storage yet.");
        return;
      }

      try {
        const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&table=company&transac=get&client_code=${activeClientCode}`;
        console.log("Layout fetching company name from:", url);
        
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

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpenDropdown(null);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // First letter avatar
  const avatar = (username || "U").charAt(0).toUpperCase();

  return (
    <div className="flex flex-col h-screen bg-gradient-to-b from-blue-900 via-blue-950 to-black text-white">
      {/* ── HEADER ── */}
      <header
        ref={dropdownRef}
        className="bg-gradient-to-r from-blue-800 via-blue-900 to-black text-white shadow-lg sticky top-0 z-50"
      >
        <div className="flex items-center justify-between px-4 md:px-6 py-3">
          {/* ── LEFT: Logo ── */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-bold text-base md:text-lg tracking-wide text-white truncate max-w-[140px] md:max-w-none">
              {companyName || "Loading..."}
            </span>
          </div>

          {/* ── CENTER: Desktop Nav ── */}
          <nav className="hidden md:flex items-center gap-1 text-sm flex-1 justify-center">
            {(() => {
              const navItem = (icon, text, path) => {
                const isActive = location.pathname === path;
                return (
                  <a
                    href={path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(path);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer ${
                      isActive
                        ? "bg-orange-500 text-white shadow-lg shadow-orange-500/30"
                        : "text-blue-100 hover:bg-blue-800/60 hover:text-white"
                    }`}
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
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-150 ${
                      isActive
                        ? "bg-blue-700 text-white"
                        : "text-blue-100 hover:bg-blue-800/60 hover:text-white"
                    }`}
                  >
                    {icon}
                    {text}
                    <IoMdArrowDropdown
                      className={`text-lg transition-transform duration-200 ${isActive ? "rotate-180" : ""}`}
                    />
                  </button>
                );
              };

              return (
                <>
                  {navItem(
                    <LayoutDashboard size={16} />,
                    "Dashboard",
                    "/dashboard",
                  )}

                  {/* Master Data */}
                  {["1", "2", "3"].includes(loginType) && (
                    <div className="relative">
                      {dropBtn(
                        <TbDeviceImacCog size={16} />,
                        "Master Data",
                        "master",
                      )}
                      {openDropdown === "master" && (
                        <div className="absolute left-0 top-full mt-2 z-50">
                          <div className="bg-gradient-to-br from-[#172554] to-[#1e3a8a] text-white rounded-xl shadow-2xl border border-blue-400/40 p-5 min-w-[720px] grid grid-cols-3 gap-10">
                            <MenuGroup title="Administration">
                              {loginType === "1" && (
                                <MenuItem
                                  variant="mega"
                                  icon={<Building size={16} />}
                                  text="Company"
                                  to="/company"
                                />
                              )}
                              {["1", "2"].includes(loginType) && (
                                <MenuItem
                                  variant="mega"
                                  icon={<FaCity size={16} />}
                                  text="Branches"
                                  to="/branches"
                                />
                              )}
                              <MenuItem
                                variant="mega"
                                icon={<Wallet size={16} />}
                                text="PaymentModes"
                                to="/payment-modes"
                              />
                              <MenuItem
                                variant="mega"
                                icon={<FaRegIdCard size={16} />}
                                text="Accounts"
                                to="/accounts"
                              />
                              {loginType === "1" && (
                                <MenuItem
                                  variant="mega"
                                  icon={<TiGroup size={16} />}
                                  text="Logins"
                                  to="/logins"
                                />
                              )}
                              {["1", "2"].includes(loginType) && (
                                <MenuItem
                                  variant="mega"
                                  icon={<BadgeCheck size={16} />}
                                  text="Discount Approvals"
                                  to="/discount-approvals"
                                />
                              )}
                            </MenuGroup>
                            <MenuGroup title="Operations">
                              <MenuItem
                                variant="mega"
                                icon={<Network size={16} />}
                                text="Origins"
                                to="/origins"
                              />
                              <MenuItem
                                variant="mega"
                                icon={<MdTableRestaurant size={16} />}
                                text="Tables"
                                to="/tables"
                              />
                              <MenuItem
                                variant="mega"
                                icon={<CookingPot size={16} />}
                                text="Groups"
                                to="/groups"
                                />
                              <MenuItem
                                variant="mega"
                                icon={<TbSaladFilled size={16} />}
                                text="Items"
                                to="/items"
                              />
                              <MenuItem
                                variant="mega"
                                icon={<Boxes size={16} />}
                                text="Products"
                                to="/products"
                              />
                              <MenuItem
                                variant="mega"
                                icon={<NotebookPen size={16} />}
                                text="Issue Type"
                                to="/issue-type"
                              />
                            </MenuGroup>
                            <MenuGroup title="Ingredient Management">
                              <MenuItem
                                variant="mega"
                                icon={<ShoppingBag size={16} />}
                                text="Ingredient Purchase"
                                to="/ingredients-purchase"
                              />
                              <MenuItem
                                variant="mega"
                                icon={<BaggageClaim size={16} />}
                                text="Ingredient Issue"
                                to="/ingredients-issue"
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
    navigate("/orders", { state: { autoSelectTable: "Take Away" } });
  }}
  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer ${
    location.pathname === "/orders"
      ? "bg-orange-500 text-white shadow-lg shadow-orange-500/30"
      : "text-blue-100 hover:bg-blue-800/60 hover:text-white"
  }`}
>
  <FaCarrot size={16} /> Take Away
</a>	
<a
  href="/orders"
  onClick={(e) => {
    e.preventDefault();
    navigate("/orders", { state: {} }); // Passing empty state triggers a "fresh" start
  }}
  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer ${
    location.pathname === "/orders" && !location.state?.autoSelectTable
      ? "bg-orange-500 text-white shadow-lg shadow-orange-500/30"
      : "text-blue-100 hover:bg-blue-800/60 hover:text-white"
  }`}
>
  <ShoppingCart size={16} /> Orders
</a>
                  {navItem(<LuSoup size={16} />, "Kitchen", "/kots-by-kitchen")}
                  {navItem(<CreditCard size={16} />, "Checkout", "/checkout")}
                  {navItem(<Banknote size={16} />, "Payments", "/payments")}

                  {/* Reports Dropdown - Accessible to everyone for Sales, structural links are conditional */}
                  <div className="relative">
                    {dropBtn(<FileText size={16} />, "Reports", "reports")}
                    {openDropdown === "reports" && (
                      <div className="absolute left-0 top-full mt-2 z-50 bg-gradient-to-br from-[#172554] to-[#1e3a8a] border border-blue-400/40 rounded-xl shadow-2xl py-2 min-w-[220px]">
                        {/* KOT: Restricted to loginType 1 or 2 */}
                        {["1", "2"].includes(loginType) && (
                          <a
                            href="/kots"
                            onClick={(e) => {
                              e.preventDefault();
                              navigate("/kots");
                              setOpenDropdown(null);
                            }}
                            className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                              location.pathname === "/kots"
                                ? "bg-orange-500/20 text-orange-400 font-semibold"
                                : "text-blue-100 hover:bg-blue-700/40 hover:text-white"
                            }`}
                          >
                            <span className={location.pathname === "/kots" ? "text-orange-400" : "text-blue-400"}>
                              <ClipboardList size={15} />
                            </span>
                            KOT
                          </a>
                        )}

                        {/* Sales: Shown to EVERY login type */}
                        <a
                          href="/sales"
                          onClick={(e) => {
                            e.preventDefault();
                            navigate("/sales");
                            setOpenDropdown(null);
                          }}
                          className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                            location.pathname === "/sales"
                              ? "bg-orange-500/20 text-orange-400 font-semibold"
                              : "text-blue-100 hover:bg-blue-700/40 hover:text-white"
                          }`}
                        >
                          <span className={location.pathname === "/sales" ? "text-orange-400" : "text-blue-400"}>
                            <ClipboardList size={15} />
                          </span>
                          Sales
                        </a>

                        {loginType === "1" && (
                          <a
                            href="/reprint-report"
                            onClick={(e) => {
                              e.preventDefault();
                              navigate("/reprint-report");
                              setOpenDropdown(null);
                            }}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer text-blue-100 hover:bg-blue-700/40 hover:text-white"
                          >
                            <span className="text-blue-400">
                              <ClipboardList size={15} />
                            </span>
                            Reprint Report
                          </a>
                        )}

                        <a
                          href="/gst-report"
                          onClick={(e) => {
                            e.preventDefault();
                            navigate("/gst-report");
                            setOpenDropdown(null);
                          }}
                          className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                            location.pathname === "/gst-report"
                              ? "bg-orange-500/20 text-orange-400 font-semibold"
                              : "text-blue-100 hover:bg-blue-700/40 hover:text-white"
                          }`}
                        >
                          <span
                            className={
                              location.pathname === "/gst-report"
                                ? "text-orange-400"
                                : "text-blue-400"
                            }
                          >
                            <FileText size={15} />
                          </span>
                          GST Report
                        </a>


                        {/* Ingredient Submenu & Ledger Reports: Restricted to loginType 1 or 2 */}
                       
                            {/* Ingredient Report submenu */}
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
                                className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-blue-700/40 hover:text-white cursor-pointer transition-colors text-sm text-blue-100"
                              >
                                <span className="flex items-center gap-3">
                                  <span className="text-blue-400">
                                    <ChartBarIncreasing size={15} />
                                  </span>
                                  Ingredient Report
                                </span>
                                <IoMdArrowDropdown
                                  className={`text-base transition-transform text-blue-400 ${ingredientSubMenu ? "rotate-180" : "rotate-0"}`}
                                />
                              </div>
                              {ingredientSubMenu && (
                                <div className="bg-blue-800/30 border-l-2 border-yellow-400/60 ml-4 mr-2 rounded-lg">
                                  {[
                                    {
                                      icon: <CircleCheck size={14} />,
                                      text: "Outstanding Report",
                                      to: "/ingredient-outstanding",
                                    },
                                    {
                                      icon: <Layers size={14} />,
                                      text: "Item Wise Report",
                                      to: "/ingredient-itemwise",
                                    },
                                    {
                                      icon: <NotebookPen size={14} />,
                                      text: "Ledger Report",
                                      to: "/ingredient-ledger",
                                    },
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
                                      className={`flex items-center gap-3 px-4 py-2 text-xs transition-colors cursor-pointer rounded-lg ${
                                        location.pathname === item.to
                                          ? "bg-orange-500/20 text-orange-400 font-semibold"
                                          : "text-blue-200 hover:bg-blue-700/40 hover:text-white"
                                      }`}
                                    >
                                      <span
                                        className={
                                          location.pathname === item.to
                                            ? "text-orange-400"
                                            : "text-blue-400"
                                        }
                                      >
                                        {item.icon}
                                      </span>
                                      {item.text}
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
							
							 {["1", "2"].includes(loginType) && (
                          <>

                            {[
                              {
                                icon: <ScrollText size={15} />,
                                text: "TimeWise Sales",
                                to: "/time-wise-sales",
                              },
                              {
                                icon: <FileUser size={15} />,
                                text: "Account Ledger",
                                to: "/account-ledger",
                              },
                            ].map((item) => (
                              <a
                                key={item.to}
                                href={item.to}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigate(item.to);
                                  setOpenDropdown(null);
                                }}
                                className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                                  location.pathname === item.to
                                    ? "bg-orange-500/20 text-orange-400 font-semibold"
                                    : "text-blue-100 hover:bg-blue-700/40 hover:text-white"
                                }`}
                              >
                                <span
                                  className={
                                    location.pathname === item.to
                                      ? "text-orange-400"
                                      : "text-blue-400"
                                  }
                                >
                                  {item.icon}
                                </span>
                                {item.text}
                              </a>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </nav>

          {/* ── RIGHT: Profile + Logout ── */}
          <div className="flex items-center gap-2 md:gap-3">
            <div
              className="relative"
              onMouseEnter={() => setProfileHover(true)}
              onMouseLeave={() => setProfileHover(false)}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 flex items-center justify-center text-white font-bold text-sm cursor-pointer border-2 border-blue-400 hover:border-yellow-400 transition-colors select-none shadow-lg">
                {avatar}
              </div>

              {profileHover && (
                <div className="absolute right-0 top-full mt-2 z-50 bg-blue-950 border border-blue-700 rounded-xl shadow-2xl p-3 min-w-[160px] pointer-events-none">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 flex items-center justify-center text-white font-bold text-xs">
                      {avatar}
                    </div>
                    <div>
                      <p className="text-white font-semibold text-xs leading-tight">
                        {username}
                      </p>
                      <p className="text-blue-400 text-xs leading-tight">
                        {branch}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-blue-800 mt-2 pt-1">
                    <p className="text-gray-400 text-xs">
                      {loginType === "1"
                        ? "Super Admin"
                        : loginType === "2"
                          ? "Admin"
                          : loginType === "3"
                            ? "Manager"
                            : "Staff"}
                    </p>
                  </div>
                  <div className="absolute -top-1.5 right-3 w-3 h-3 bg-blue-950 border-l border-t border-blue-700 rotate-45" />
                </div>
              )}
            </div>

            <button
              onClick={logout}
              title="Logout"
              className="hidden md:flex items-center gap-1.5 bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              <LogOut size={15} /> Logout
            </button>

            <button
              className="p-1.5 rounded-lg hover:bg-blue-800 transition-colors md:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* ── MOBILE MENU ── */}
        {menuOpen && (
          <div className="bg-blue-950 text-white flex flex-col space-y-0.5 p-3 border-t border-blue-800 md:hidden">
            <MenuItem
              icon={<LayoutDashboard size={17} />}
              text="Dashboard"
              to="/dashboard"
            />

            {["1", "2", "3"].includes(loginType) && (
              <>
                <button
                  onClick={() => toggleDropdown("master")}
                  className="flex items-center justify-between w-full py-2 px-2 rounded hover:bg-blue-900 transition-colors"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <TbDeviceImacCog size={17} /> Master Data
                  </span>
                  <IoMdArrowDropdown
                    className={`text-xl transition-transform duration-200 ${openDropdown === "master" ? "rotate-180" : ""}`}
                  />
                </button>
                {openDropdown === "master" && (
                  <div className="pl-4 space-y-0.5 border-l border-blue-700 ml-2">
                    {loginType === "1" && (
                      <MenuItem
                        icon={<Building size={16} />}
                        text="Company"
                        to="/company"
                      />
                    )}
                    {["1", "2"].includes(loginType) && (
                      <MenuItem
                        icon={<FaCity size={16} />}
                        text="Branches"
                        to="/branches"
                      />
                    )}
                    <MenuItem
                      icon={<Wallet size={16} />}
                      text="PaymentModes"
                      to="/payment-modes"
                    />
                    <MenuItem
                      icon={<FaRegIdCard size={16} />}
                      text="Accounts"
                      to="/accounts"
                    />
                    <MenuItem
                      icon={<Network size={16} />}
                      text="Origins"
                      to="/origins"
                    />
                    {loginType === "1" && (
                      <MenuItem
                        icon={<TiGroup size={16} />}
                        text="Logins"
                        to="/logins"
                      />
                    )}
                    {["1", "2"].includes(loginType) && (
                      <MenuItem
                        icon={<BadgeCheck size={16} />}
                        text="Discount Approvals"
                        to="/discount-approvals"
                      />
                    )}
                    <MenuItem
                      icon={<MdTableRestaurant size={16} />}
                      text="Tables"
                      to="/tables"
                    />
                    <MenuItem
                      icon={<CookingPot size={16} />}
                      text="Groups"
                      to="/groups"
                    />
                    <MenuItem
                      icon={<TbSaladFilled size={16} />}
                      text="Items"
                      to="/items"
                    />
                    <MenuItem
                      icon={<Boxes size={16} />}
                      text="Products"
                      to="/products"
                    />
                    <MenuItem
                      icon={<NotebookPen size={16} />}
                      text="Issue Type"
                      to="/issue-type"
                    />
                    <MenuItem
                      icon={<ShoppingBag size={16} />}
                      text="Ingredient Purchase"
                      to="/ingredients-purchase"
                    />
                    <MenuItem
                      icon={<BaggageClaim size={16} />}
                      text="Ingredient Issue"
                      to="/ingredients-issue"
                    />
                  </div>
                )}
              </>
            )}
<div 
  onClick={() => {
    navigate("/orders", { state: { autoSelectTable: "Take Away" } });
    setMenuOpen(false);
  }}
  className="flex items-center gap-2 py-2 px-2 rounded hover:bg-blue-900 transition-colors cursor-pointer text-sm"
>
  <FaCarrot size={17} /> Take Away
</div>
 <div
  onClick={() => {
    navigate("/orders", { state: {} }); // Force fresh state
    setMenuOpen(false);
  }}
  className="flex items-center gap-2 py-2 px-2 rounded hover:bg-blue-900 transition-colors cursor-pointer text-sm"
>
  <ShoppingCart size={17} /> Orders
</div>
            <MenuItem
              icon={<LuSoup size={17} />}
              text="Kitchen"
              to="/kots-by-kitchen"
            />
            <MenuItem
              icon={<CreditCard size={17} />}
              text="Checkout"
              to="/checkout"
            />
            <MenuItem
              icon={<Banknote size={17} />}
              text="Payments"
              to="/payments"
            />

            {/* Reports Mobile Dropdown - Shown to everyone, child components filtered internally */}
            <>
              <button
                onClick={() => toggleDropdown("reports")}
                className="flex items-center justify-between w-full py-2 px-2 rounded hover:bg-blue-900 transition-colors"
              >
                <span className="flex items-center gap-2 text-sm">
                  <FileText size={17} /> Reports
                </span>
                <IoMdArrowDropdown
                  className={`text-xl transition-transform duration-200 ${openDropdown === "reports" ? "rotate-180" : ""}`}
                />
              </button>
              {openDropdown === "reports" && (
                <div className="pl-4 space-y-0.5 border-l border-blue-700 ml-2">
                  {/* KOT: Filtered mobile view */}
                  {["1", "2"].includes(loginType) && (
                    <MenuItem
                      icon={<ClipboardList size={16} />}
                      text="KOT"
                      to="/kots"
                    />
                  )}
                  
                  {/* Sales: Universal mobile view */}
                  <MenuItem
                    icon={<ClipboardList size={16} />}
                    text="Sales"
                    to="/sales"
                  />

                  <MenuItem
                    icon={<FileText size={16} />}
                    text="GST Report"
                    to="/gst-report"
                  />


                  <MenuItem
                    icon={<ClipboardList size={16} />}
                    text="Sales"
                    to="/sales"
                  />

                  {/* Rest of items: Filtered mobile view */}
                  
                      <button
                        onClick={() => setIngredientSubMenu(!ingredientSubMenu)}
                        className="flex items-center justify-between w-full py-2 px-2 text-sm rounded hover:bg-blue-900"
                      >
                        <span className="flex items-center gap-2">
                          <ChartBarIncreasing size={16} /> Ingredient Report
                        </span>
                        <IoMdArrowDropdown
                          className={`transition-transform ${ingredientSubMenu ? "rotate-180" : ""}`}
                        />
                      </button>
                      {ingredientSubMenu && (
                        <div className="pl-4 space-y-0.5 border-l border-blue-700 ml-2">
                          <MenuItem
                            icon={<CircleCheck size={14} />}
                            text="Outstanding Report"
                            to="/ingredient-outstanding"
                          />
                          <MenuItem
                            icon={<Layers size={14} />}
                            text="Item Wise Report"
                            to="/ingredient-itemwise"
                          />
                          <MenuItem
                            icon={<NotebookPen size={14} />}
                            text="Ledger Report"
                            to="/ingredient-ledger"
                          />
                        </div>
                      )}
					  {["1", "2"].includes(loginType) && (
                    <>
                      <MenuItem
                        icon={<ScrollText size={16} />}
                        text="TimeWise Sales"
                        to="/time-wise-sales"
                      />
                      <MenuItem
                        icon={<FileUser size={16} />}
                        text="Account Ledger"
                        to="/account-ledger"
                      />
                    </>
                  )}
                </div>
              )}
            </>

            {/* Mobile info & logout */}
            <div className="pt-2 border-t border-blue-800 mt-1">
              <div className="flex items-center gap-2 px-2 py-2 mb-1">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 flex items-center justify-center text-white font-bold text-sm">
                  {avatar}
                </div>
                <div>
                  <p className="text-white text-sm font-semibold leading-tight">
                    {username}
                  </p>
                  <p className="text-blue-400 text-xs leading-tight">
                    {branch}
                  </p>
                </div>
              </div>
              <button
                onClick={logout}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-3 py-2 rounded-lg w-full text-sm font-medium transition-colors"
              >
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 overflow-y-auto p-6 bg-blue-900/60 backdrop-blur-sm rounded-t-lg">
        {children}
      </main>
    </div>
  );
}

export default Layout;