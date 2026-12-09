// Web Push for this device: asks for permission, subscribes, and stores the subscription in
// `push_subscriptions`, where the server job (Rae Hub's supabase/functions/tick) sends reminders to.
//
// On iPhone and iPad, web apps can receive notifications only when installed (Safari → Share →
// Add to Home Screen) and opened from the Home Screen, on iOS 16.4 or later.
import { currentUserId, supabase } from "../lib/supabase";
import { isTauri } from "../lib/platform";
import { check } from "./errors";

export type PushState =
  /** This device can't receive web push (e.g. the desktop app, or an old browser). */
  | "unsupported"
  /** iPhone/iPad in Safari: the app must be added to the Home Screen first. */
  | "needs-install"
  /** The user blocked notifications; only the browser's / system's settings can undo that. */
  | "denied"
  | "enabled"
  | "disabled";

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent)
  // iPadOS reports itself as a Mac
  || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const pushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** The service worker, once registered (main.tsx); gives up rather than waiting forever. */
async function serviceWorker(): Promise<ServiceWorkerRegistration> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("The app's service worker isn't running; reload the app and try again")), 10_000));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

export async function getPushState(): Promise<PushState> {
  if (isTauri()) return "unsupported";
  if (isIos() && !isStandalone()) return "needs-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "disabled";
  const subscription = await (await serviceWorker()).pushManager.getSubscription();
  return subscription ? "enabled" : "disabled";
}

/** The VAPID public key as the bytes `pushManager.subscribe` wants. */
function applicationServerKey(): Uint8Array<ArrayBuffer> {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key) throw new Error("VITE_VAPID_PUBLIC_KEY is not set (see docs/supabase-migration.md)");
  const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

async function saveSubscription(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys?.auth) throw new Error("The browser returned an incomplete subscription");
  const { error } = await supabase.from("push_subscriptions").upsert(
    { user_id: currentUserId(), endpoint, p256dh: keys.p256dh, auth: keys.auth, user_agent: navigator.userAgent },
    { onConflict: "endpoint" },
  );
  check(error, "Failed to save this device for notifications");
}

/**
 * Turns notifications on for this device. Call it straight from a tap or click: iOS only shows
 * the permission prompt in response to one.
 */
export async function enablePush(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(permission === "denied"
      ? "Notifications are blocked. Allow them for this app in the system or browser settings."
      : "Notifications were not allowed.");
  }
  const registration = await serviceWorker();
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey() });
  await saveSubscription(subscription);
}

/** Turns notifications off for this device: removes it from the server and unsubscribes. */
export async function disablePush(): Promise<void> {
  const subscription = await (await serviceWorker()).pushManager.getSubscription();
  if (!subscription) return;
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  check(error, "Failed to remove this device from notifications");
  await subscription.unsubscribe();
}

/**
 * Re-saves this device's subscription on start, in case the server dropped it or the browser
 * renewed it. Does nothing unless notifications are enabled.
 */
export async function refreshPushSubscription(): Promise<void> {
  if ((await getPushState()) !== "enabled") return;
  const subscription = await (await serviceWorker()).pushManager.getSubscription();
  if (subscription) await saveSubscription(subscription);
}
