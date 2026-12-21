import { Link, useLocation } from "react-router-dom";

function MenuItem({ icon, text, to, collapsed }) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link
      to={to}
      className={`flex items-center gap-3 px-4 py-2 rounded 
        ${isActive ? "bg-orange-600 font-semibold" : "hover:bg-orange-500"}
        ${collapsed ? "justify-center" : "w-full text-left"}`}
    >
      {icon} {!collapsed && text}
    </Link>
  );
}

export default MenuItem;
