import { useEffect } from "react";
import { currentUserId, supabase } from "../../lib/supabase";
import { getTasks } from "../../api/tasks";
import { dueSummary } from "../../lib/dueSummary";

type Notify = (title: string, body?: string) => void;

/** Native notifications through the Tauri plugin, asking for permission once if needed. */
async function nativeNotifier(): Promise<Notify | null> {
  const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
  const granted = (await isPermissionGranted()) || (await requestPermission()) === "granted";
  return granted ? (title, body) => sendNotification({ title, body }) : null;
}

/**
 * Notifications in the desktop app, which can't receive Web Push:
 * - on start, a summary of overdue tasks and tasks due within a week;
 * - while running (also hidden in the tray), the server's reminders and "task created"
 *   messages, received on the user's private Realtime channel (see broadcastToDesktop in
 *   Rae Hub's supabase/functions/tick/index.ts).
 * In Rae Hub the hub starts them once, whichever screen is open (src/module/background.ts), and
 * they go through it (`host.notify`, given as `notify`), which shows them natively and asks for
 * permission itself; on its own the calendar starts them (DesktopNotifications) and calls the Tauri
 * plugin. Returns how to stop them.
 */
export function startDesktopNotifications(hubNotify?: Notify): () => void {
  let channel: ReturnType<typeof supabase.channel> | null = null;
  let cancelled = false;

  (async () => {
    const notify = hubNotify ?? await nativeNotifier();
    if (!notify || cancelled) return;

    getTasks({ completed: "incompleted" })
      .then(tasks => {
        const summary = dueSummary(tasks, new Date());
        if (summary && !cancelled) notify(summary.title, summary.body);
      })
      .catch(error => console.error("Startup summary failed", error));

    // Private channels need the signed-in user's token on the Realtime connection.
    await supabase.realtime.setAuth();
    if (cancelled) return;
    channel = supabase
      .channel(`notifications:${currentUserId()}`, { config: { private: true } })
      .on("broadcast", { event: "notification" }, ({ payload }) => {
        const { title, body } = payload as { title?: string; body?: string };
        if (title) notify(title, body);
      })
      .subscribe();
  })().catch(error => console.error("Desktop notifications failed", error));

  return () => {
    cancelled = true;
    if (channel) supabase.removeChannel(channel);
  };
}

/** The calendar on its own in the desktop app: its notifications while it runs. Renders nothing. */
export function DesktopNotifications() {
  useEffect(() => startDesktopNotifications(), []);
  return null;
}
