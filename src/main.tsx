import React from "react";
import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { ToastProvider } from "./contexts/ToastContext";
import { DataProvider } from "./contexts/DataContext";
import { AuthGate } from "./contexts/AuthContext";
import { isTauri } from "./lib/platform";

// The service worker (src/sw.ts) makes the web app installable and shows push notifications.
// The desktop app doesn't need it.
if (!isTauri()) registerSW({ immediate: true });

if (import.meta.env.DEV) import("./lib/devSafeArea").then(m => m.applyDevSafeArea());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ToastProvider>
      <AuthGate>
        <DataProvider>
          <App />
        </DataProvider>
      </AuthGate>
    </ToastProvider>
  </React.StrictMode>,
);
