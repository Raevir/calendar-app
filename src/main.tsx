import React from "react";
import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { ToastProvider } from "./contexts/ToastContext";
import { DataProvider } from "./contexts/DataContext";
import { AuthGate } from "./contexts/AuthContext";
import { isTauri } from "./lib/platform";
import { onResume, retryBrokenImages } from "./lib/resume";
import { connectStandalone } from "./lib/supabase";
// Page-wide styles: only the standalone app sets them; as a module, the hub does.
import "./App.css";

// On its own, the calendar signs in itself; in Rae Hub, the hub does (src/module/index.tsx).
connectStandalone();

// The service worker (src/sw.ts) makes the web app installable and shows push notifications.
// The desktop app doesn't need it.
if (!isTauri()) registerSW({ immediate: true });

// Images cut off when the app was put away are never asked for again by the browser.
onResume(retryBrokenImages);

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
