
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";

const root = ReactDOM.createRoot(document.getElementById("root"));

// Codespaces: open from root (/)
// Local and live: use the configured deployment path
const basename = window.location.hostname.endsWith(".app.github.dev")
  ? "/"
  : "/dzitalinfo-hotel-restaurant-system/rest";

root.render(
  <BrowserRouter basename={basename}>
    <App />
  </BrowserRouter>
);
