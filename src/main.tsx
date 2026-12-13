import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "../styles.css";
import "./desktop-refresh.css";
import "./shell-refresh.css";
import "./writing-refresh.css";
import "./research-refresh.css";
import "./desktop-motion.css";
import "./confirmation.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
