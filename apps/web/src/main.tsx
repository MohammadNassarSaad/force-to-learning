import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { shouldRegisterServiceWorker } from "@/utils/runtime";
import { App } from "./App";
import "./index.css";

if (shouldRegisterServiceWorker(import.meta.env.MODE)) {
  registerSW({
    immediate: true
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
