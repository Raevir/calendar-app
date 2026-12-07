import { useEffect, useState } from "react";
import { FaBell, FaBellSlash } from "react-icons/fa6";
import { Button } from "../ui/Button";
import { useToast } from "../../contexts/ToastContext";
import { disablePush, enablePush, getPushState, PushState, refreshPushSubscription } from "../../api/push";

/**
 * Turns due-soon reminders on or off for this device. Hidden where web push can't work (the
 * desktop app, which shows its own notifications).
 */
export function NotificationsButton({ onDone, variant = "button" }: {
  onDone?: () => void;
  /** "row": a full-width list row, for the phone's More sheet. */
  variant?: "button" | "row";
}) {
  const [state, setState] = useState<PushState | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    getPushState().then(setState).catch(() => setState("unsupported"));
    refreshPushSubscription().catch(() => { /* retried on the next start */ });
  }, []);

  if (state === null || state === "unsupported") return null;

  const handleClick = async () => {
    if (state === "needs-install") {
      showToast(
        "To get reminders on this device: tap Share, then “Add to Home Screen”, and open the app from the Home Screen.",
        { type: "info", persistent: true },
      );
      return;
    }
    if (state === "denied") {
      showToast("Notifications are blocked. Allow them for this app in the system or browser settings.", { type: "error", persistent: true });
      return;
    }

    setIsBusy(true);
    try {
      if (state === "enabled") {
        if (!confirm("Stop reminders on this device?")) return;
        await disablePush();
        showToast("Reminders turned off on this device", { type: "success" });
      } else {
        // No await before this: iOS only asks for permission straight from a tap.
        await enablePush();
        showToast("Reminders turned on for this device", { type: "success" });
        onDone?.();
      }
    } catch (error) {
      showToast(`${error instanceof Error ? error.message : error}`, { type: "error", persistent: true });
    } finally {
      setIsBusy(false);
      setState(await getPushState().catch(() => state));
    }
  };

  const enabled = state === "enabled";

  if (variant === "row") {
    return (
      <button
        onClick={handleClick}
        disabled={isBusy}
        className="w-full h-14 flex items-center gap-4 px-2 rounded-lg text-left text-base active:bg-white/10 disabled:opacity-50"
      >
        <span className={`w-6 text-lg flex justify-center ${enabled ? "text-green-400" : "text-gray-300"}`}>
          {enabled ? <FaBell /> : <FaBellSlash />}
        </span>
        <span className="flex-1">Reminders</span>
        <span className={`text-sm ${enabled ? "text-green-400" : "text-gray-500"}`}>{enabled ? "On" : "Off"}</span>
      </button>
    );
  }

  return (
    <Button
      color={enabled ? "success" : "info"}
      onClick={handleClick}
      disabled={isBusy}
      title={enabled ? "Reminders are on for this device" : "Get due-soon reminders on this device"}
    >
      <div className="flex items-center gap-2 whitespace-nowrap">
        {enabled ? <FaBell /> : <FaBellSlash />}
        {enabled ? "Reminders on" : "Reminders"}
      </div>
    </Button>
  );
}
