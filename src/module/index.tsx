// The calendar as a Rae Hub module: the hub imports this (see package.json "exports") and draws it
// inside its frame. Standalone, the calendar starts from src/main.tsx instead.
//
// Module mode (rae-hub/TODO.md, phase 2): the hub's bar replaces the calendar's header and bottom
// bar, a compact toolbar sits at the top of its content (ModuleToolbar), its views are addresses
// (views.ts), and its fixed layers start below the hub's bar (`data-calendar-mode` in module.css).
// No service worker of its own: the hub's serves it. Toasts, sign-in and desktop notifications are
// still the calendar's own until the later phases.
import { useEffect, useMemo } from "react";
import App from "../App";
import { ToastProvider } from "../contexts/ToastContext";
import { DataProvider } from "../contexts/DataContext";
import { AuthGate } from "../contexts/AuthContext";
import { onResume, retryBrokenImages } from "../lib/resume";
import { HubContext } from "./HubContext";
import type { ModuleProps } from "./hub";
// The calendar's own styles; the page-wide ones (Tailwind, html, body) come from the hub.
import "../module.css";

export default function CalendarModule({ host, path }: ModuleProps) {
  // Images cut off when the app was put away are never asked for again by the browser.
  useEffect(() => onResume(retryBrokenImages), []);

  // Switches the calendar's layout variables to the hub's frame while it's open (module.css).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.calendarMode = "module";
    return () => { delete root.dataset.calendarMode; };
  }, []);

  const hub = useMemo(() => ({ host, path }), [host, path]);

  return (
    <HubContext.Provider value={hub}>
      <ToastProvider>
        <AuthGate>
          <DataProvider>
            <App />
          </DataProvider>
        </AuthGate>
      </ToastProvider>
    </HubContext.Provider>
  );
}
