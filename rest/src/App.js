import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext"; // Import AuthProvider
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Orders from "./pages/Order";
import Logins from "./pages/Logins";
import Checkout from "./pages/Checkout";
import Daysale from "./pages/Daysale";
import Company from "./pages/Company";
import PaymentModes from "./pages/PaymentModes";
import Accounts from "./pages/Accounts";
import Groups from "./pages/Groups";
import Items from "./pages/Items";
import Products from "./pages/Products";
import Tables from "./pages/Tables";
import IngredientManagement from "./pages/IngredientManagement";
import IngredientIssue from "./pages/IngredientIssue";
import IssueType from "./pages/IssueType";
import Kots from "./pages/Kots";
import KotsByKitchen from "./pages/KotsByKitchen";
import OrderBySelf from "./pages/OrderBySelf";
import SelfOrderByTable from "./pages/SelfOrderByTable";
import TrackMyKots from "./pages/TrackMyKots";
import KotsDashboard from "./pages/KotsDashboard";
import Branches from "./pages/Branches";
import BillPrint from "./pages/BillPrint";
import Origins from "./pages/Origins";
import DayKots from "./pages/DayKots";
import Sales from "./pages/Sales";
import TimeWiseSalesReportsPage from "./pages/TimeWiseSalesReportsPage";
import Payments from "./pages/Payments";
import Receipt from "./pages/Receipt";
import IngredientOutstanding from "./pages/IngredientOutstanding";
import IngredientItemWise from "./pages/IngredientItemWise";
import IngredientLedger from "./pages/IngredientLedger";
import AccountLedger from "./pages/AccountLedger";
import DiscountApprovals from "./pages/DiscountApprovals";
import ProtectedRoute from "./components/ProtectedRoute"; // Import ProtectedRoute
import ReprintReport from "./pages/ReprintReport";
import GstReport from "./pages/GstReport";
import ItemWiseReport from "./pages/ItemWiseReport";
import ServiceTypes from "./pages/ServiceTypes";
import SelfOrderByOtp from "./pages/SelfOrderByOtp";
import MenuPage from "./pages/MenuPage";
import LogDetailsReport from "./pages/LogDetailsReport";
import Layout from "./components/Layout";

// 🚫 Simple fallback for any path that doesn't match a defined route
// (remember: <BrowserRouter basename="/dzitalinfo-restaurant"> in index.js
// already strips that prefix before any of these routes are matched,
// so paths here should NOT include the "/dzitalinfo-restaurant" prefix).
function NotFound() {
  return (
    <div style={{ padding: "40px", textAlign: "center" }}>
      <h2>404 - Page Not Found</h2>
      <p>The page you're looking for doesn't exist.</p>
    </div>
  );
}

// 🛰️ GLOBAL API NETWORK INTERCEPTOR COMPONENT
// 🛰️ GLOBAL API NETWORK INTERCEPTOR COMPONENT
function GlobalFetchInterceptor() {
  const { clientCode } = useAuth();

  useEffect(() => {
    // Save the original fetch function
    const originalFetch = window.fetch;

    // Override the global window.fetch function
    window.fetch = async function (url, options = {}) {
      let modifiedUrl = url;

      // Only alter requests going to your PHP backend API
      if (typeof modifiedUrl === "string" && modifiedUrl.includes("api.php")) {
        // 1. Append module=rest if missing from the request URL
        if (!modifiedUrl.includes("module=")) {
          modifiedUrl += `${modifiedUrl.includes("?") ? "&" : "?"}module=rest`;
        }

        // 2. Append client_code if active and missing from the request URL
        if (clientCode) {
          if (!modifiedUrl.includes("client_code=")) {
            modifiedUrl += `${modifiedUrl.includes("?") ? "&" : "?"}client_code=${encodeURIComponent(clientCode)}`;
          }

          // If it's a POST request with JSON body payload, inject client_code inside the body as well
          if (
            options.body &&
            typeof options.body === "string" &&
            options.headers?.["Content-Type"]?.includes("application/json")
          ) {
            try {
              const bodyObj = JSON.parse(options.body);
              if (!bodyObj.client_code) {
                bodyObj.client_code = clientCode;
                options.body = JSON.stringify(bodyObj);
              }
            } catch (e) {
              console.error("Failed to inject client_code into body json payload", e);
            }
          }
        }
      }

      // Call the original browser fetch method with our injected configurations
      return originalFetch(modifiedUrl, options);
    };

    // Clean up interceptor on unmount to prevent memory leak cycles
    return () => {
      window.fetch = originalFetch;
    };
  }, [clientCode]);

  return null; // This component doesn't render any visible UI
}

function App() {
  return (
    // Wrap the app with AuthProvider so the authentication state is available globally
    <AuthProvider>
      {/* 🚀 Mount interceptor inside provider so it safely listens to active clientCode updates */}
      <GlobalFetchInterceptor />

      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Login />} />
        <Route path="login" element={<Login />} />
        <Route path="order-self/:clientCode/:tableName" element={<OrderBySelf />} />
        <Route
          path="self-order-by-table/:branch"
          element={<SelfOrderByTable />}
        />
        <Route
          path="track-my-kots/:clientCode/:tableName"
          element={<TrackMyKots />}
        />
      
        <Route path="kots-dashboard/:branch" element={<KotsDashboard />} />
        <Route path="bill-print/:transaction_number" element={<BillPrint />} />
        <Route path="/receipt/:transaction_number" element={<Receipt />} />

        {/* Protected Route */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />{" "}
            </ProtectedRoute>
          }
        />
        <Route
          path="/logins"
          element={
            <ProtectedRoute>
              <Logins />
            </ProtectedRoute>
          }
        />
        <Route
          path="/discount-approvals"
          element={
            <ProtectedRoute>
              <DiscountApprovals />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <Orders />
            </ProtectedRoute>
          }
        />
		<Route path="/menu/:clientCode" element={<MenuPage />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <Checkout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/daysale"
          element={
            <ProtectedRoute>
              <Daysale />
            </ProtectedRoute>
          }
        />
        <Route
          path="/company"
          element={
            <ProtectedRoute>
              <Company />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payment-modes"
          element={
            <ProtectedRoute>
              <PaymentModes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/accounts"
          element={
            <ProtectedRoute>
              <Accounts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/groups"
          element={
            <ProtectedRoute>
              <Groups />
            </ProtectedRoute>
          }
        />
        <Route
          path="/items"
          element={
            <ProtectedRoute>
              <Items />
            </ProtectedRoute>
          }
        />
        <Route
          path="/products"
          element={
            <ProtectedRoute>
              <Products />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tables"
          element={
            <ProtectedRoute>
              <Tables />
            </ProtectedRoute>
          }
        />
        <Route
          path="/issue-type"
          element={
            <ProtectedRoute>
              <IssueType />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ingredients-purchase"
          element={
            <ProtectedRoute>
              <IngredientManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ingredients-issue"
          element={
            <ProtectedRoute>
              <IngredientIssue />
            </ProtectedRoute>
          }
        />

        <Route
          path="/kots"
          element={
            <ProtectedRoute>
              <Kots />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales"
          element={
            <ProtectedRoute>
              <Sales />
            </ProtectedRoute>
          }
        />
        <Route
          path="/time-wise-sales"
          element={
            <ProtectedRoute>
              <TimeWiseSalesReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/kots-by-kitchen"
          element={
            <ProtectedRoute>
              <KotsByKitchen />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ingredient-outstanding"
          element={
            <ProtectedRoute>
              <IngredientOutstanding />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ingredient-itemwise"
          element={
            <ProtectedRoute>
              <IngredientItemWise />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ingredient-ledger"
          element={
            <ProtectedRoute>
              <IngredientLedger />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account-ledger"
          element={
            <ProtectedRoute>
              <AccountLedger />
            </ProtectedRoute>
          }
        />

        <Route
          path="/branches"
          element={
            <ProtectedRoute>
              <Branches />
            </ProtectedRoute>
          }
        />
        <Route
          path="/origins"
          element={
            <ProtectedRoute>
              <Origins />
            </ProtectedRoute>
          }
        />
        <Route
          path="/daykots"
          element={
            <ProtectedRoute>
              <DayKots />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payments"
          element={
            <ProtectedRoute>
              <Payments />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reprint-report"
          element={
            <ProtectedRoute>
              <ReprintReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/gst-report"
          element={
            <ProtectedRoute>
              <GstReport />
            </ProtectedRoute>
          }
        />

        <Route
          path="/item-wise-report"
          element={
            <ProtectedRoute>
              <ItemWiseReport />
            </ProtectedRoute>
          }
        />
        <Route
          path="/service-types"
          element={
            <ProtectedRoute>
              <ServiceTypes />
            </ProtectedRoute>
          }
        />

        {/* ✅ Self-order (QR / no-login) route.
            Real URL in the browser = /dzitalinfo-restaurant/order-page/:branch
            because basename adds that prefix automatically. */}
        <Route path="/order-page/:clientCode" element={<SelfOrderByOtp />} />

        {/* 🚫 Catch-all: anything not matched above shows a proper 404
            instead of a blank screen. */}
        <Route
          path="/log-details-report"
          element={
            <ProtectedRoute>
              <Layout>
                <LogDetailsReport />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* 🚫 Catch-all: anything not matched above shows a proper 404
            instead of a blank screen. */}
        <Route path="*" element={<NotFound />} />

      </Routes>
    </AuthProvider>
  );
}

export default App;