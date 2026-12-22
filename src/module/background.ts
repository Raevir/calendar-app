// The calendar's background task in Rae Hub (the contract's ModuleBackground): the hub starts it
// once after sign-in, whichever screen is open. In the desktop app: the summary of tasks that need
// attention once at start, and the server's reminders while it runs (DesktopNotifications.tsx).
// Elsewhere nothing: phones and browsers get Web Push. What it needs is loaded only in the desktop app.
import { isTauri } from "../lib/platform";
import type { BackgroundProps } from "./hub";

export default function calendarBackground({ host, account }: BackgroundProps): () => void {
  if (!isTauri()) return () => {};
  let stop: (() => void) | null = null;
  let stopped = false;
  Promise.all([import("../lib/supabase"), import("../components/features/DesktopNotifications")])
    .then(([{ connectToHub }, { startDesktopNotifications }]) => {
      if (stopped) return;
      connectToHub(account);
      stop = startDesktopNotifications(host.notify);
    })
    .catch(error => console.error("Desktop notifications failed", error));
  return () => {
    stopped = true;
    stop?.();
  };
}
