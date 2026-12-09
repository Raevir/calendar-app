// Module mode: the calendar's toasts are the hub's (host.toast), so the whole hub has one toast area.
// Components keep calling useToast().showToast; only where the toast goes changes. The hub places
// its toasts itself, so `position` and `durationMs` don't apply here.
import { ReactNode, useMemo } from "react";
import { ToastContext, type ToastOptions } from "../contexts/ToastContext";
import type { HostServices } from "./hub";

export function HubToasts({ host, children }: { host: HostServices; children: ReactNode }) {
  const value = useMemo(() => ({
    showToast: (message: string, options?: ToastOptions) => {
      const type = options?.type === "loading" ? "info" : options?.type;
      host.toast(message, { type, action: options?.action, persistent: options?.persistent });
      // The hub's toasts close themselves (or by their own button): nothing to dismiss by id.
      return "";
    },
    dismissToast: () => {},
  }), [host]);

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}
