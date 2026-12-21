import { NavLink } from "react-router-dom";

function MenuItem({
  icon,
  text,
  to,
  collapsed = false,
  variant = "sidebar",
  className = "",
}) {
  // ---------- SIDEBAR STYLE ----------
  if (variant === "sidebar") {
    return (
      <NavLink
        to={to}
        className={({ isActive }) => {
          if (isActive) {
            return `flex items-center gap-2 px-3 py-2 rounded transition-all duration-200 bg-orange-600 text-white shadow-md ${
              collapsed ? "justify-center" : ""
            }`;
          }
          const inactiveTextColor = className || "text-gray-200";
          return `flex items-center gap-2 px-3 py-2 rounded transition-all duration-200 ${inactiveTextColor} hover:bg-blue-800 hover:text-white ${
            collapsed ? "justify-center" : ""
          }`;
        }}
      >
        {icon}
        {!collapsed && <span className="text-sm">{text}</span>}
      </NavLink>
    );
  }

  // ---------- MEGA MENU STYLE ----------
  const megaTextColor = className || "text-gray-200";
  return (
    <NavLink
      to={to}
      className={`flex items-center gap-2 px-2 py-1.5 text-sm rounded hover:bg-orange-600 hover:text-white transition-colors ${megaTextColor}`}
    >
      <span className="opacity-80">{icon}</span>
      <span className="whitespace-nowrap">{text}</span>
    </NavLink>
  );
}

export default MenuItem;