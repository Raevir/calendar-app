// The calendar as a Rae Hub module: the hub imports this (see package.json "exports") and draws it
// inside its frame. Standalone, the calendar starts from src/main.tsx instead.
//
// Module mode (rae-hub/TODO.md, phase 2): the calendar keeps its pull-down header (desktop, beside
// the hub's rail) and its bottom bar (phones), its views are addresses (views.ts), and its fixed
// layers keep clear of the hub's navigation (`data-calendar-mode` in module.css).
// No service worker of its own: the hub's serves it. Sign-in is the hub's too: the calendar uses
// the hub's Supabase client and account. Toasts and desktop notifications are still the calendar's
// own until the later phases.
import { useEffect, useMemo } from "react";
import App from "../App";
import { ToastProvider } from "../contexts/ToastContext";
import { DataProvider } from "../contexts/DataContext";
import { HubAccount } from "../contexts/AuthContext";
import { connectToHub } from "../lib/supabase";
import { track } from "../lib/activity";
import { onResume, retryBrokenImages } from "../lib/resume";
import { HubContext } from "./HubContext";
import type { ModuleProps } from "./hub";
// The calendar's own styles; the page-wide ones (Tailwind, html, body) come from the hub.
import "../module.css";

export default function CalendarModule({ host, path, account }: ModuleProps) {
  // The hub's client and account, before anything below asks for data.
  connectToHub(account);

  // The activity bar counts the calendar's requests through the hub's client too. (A failed request
  // is the caller's to handle; here it only stops being counted.)
  useEffect(() => account.watchRequests(request => { track(request).catch(() => {}); }), [account]);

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
        <HubAccount account={account}>
          <DataProvider>
            <App />
          </DataProvider>
        </HubAccount>
      </ToastProvider>
    </HubContext.Provider>
  );
}
