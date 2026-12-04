/// <reference lib="webworker" />
// Service worker of the installed web app (built by vite-plugin-pwa, see vite.config.ts):
// - keeps the app's files cached, so it opens without a connection;
// - shows the push notifications sent by the server job (supabase/functions/tick), also while
//   the app is closed or the phone is locked;
// - opens the app when a notification is tapped.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { clientsClaim } from "workbox-core";

declare let self: ServiceWorkerGlobalScope;

// A new version takes over straight away instead of waiting for every tab to close.
self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html")));

/** What the server sends (see sendPush in supabase/functions/tick/index.ts). */
interface PushPayload {
  title: string;
  body?: string;
  tag?: string;
  url?: string;
}

function readPayload(event: PushEvent): PushPayload {
  try {
    const data = event.data?.json() as PushPayload | undefined;
    if (data?.title) return data;
  } catch {
    // not JSON: show the text as it is
  }
  return { title: "Calendar", body: event.data?.text() };
}

self.addEventListener("push", event => {
  const { title, body, tag, url } = readPayload(event);
  // Every push must show a notification: iOS cancels the subscription of apps that don't.
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag,
    icon: "/pwa-192.png",
    badge: "/pwa-192.png",
    data: { url: url ?? "/" },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL((event.notification.data as { url?: string } | null)?.url ?? "/", self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = windows.find(w => new URL(w.url).origin === self.location.origin);
    if (open) {
      await open.focus();
      return;
    }
    await self.clients.openWindow(url);
  })());
});
