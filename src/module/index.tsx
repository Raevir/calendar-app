// The calendar as a Rae Hub module: the hub imports this (see package.json "exports") and draws it
// inside its frame. Standalone, the calendar starts from src/main.tsx instead.
//
// Phase 1 of moving into the hub (rae-hub/TODO.md): the calendar as it is, with its own toasts,
// sign-in and frame. Later phases use the hub's frame and services (`host`) instead.
import { useEffect } from "react";
import App from "../App";
import { ToastProvider } from "../contexts/ToastContext";
import { DataProvider } from "../contexts/DataContext";
import { AuthGate } from "../contexts/AuthContext";
import { onResume, retryBrokenImages } from "../lib/resume";
import type { ModuleProps } from "./hub";
// The calendar's own styles; the page-wide ones (Tailwind, html, body) come from the hub.
import "../module.css";

export default function CalendarModule(_props: ModuleProps) {
  // Images cut off when the app was put away are never asked for again by the browser.
  useEffect(() => onResume(retryBrokenImages), []);

  return (
    <ToastProvider>
      <AuthGate>
        <DataProvider>
          <App />
        </DataProvider>
      </AuthGate>
    </ToastProvider>
  );
}
