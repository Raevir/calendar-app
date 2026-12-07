// Coming back to the app. iOS doesn't reload a Home Screen web app when it is opened again: it
// thaws the page it froze, and whatever was loading at that moment (images above all) was
// cancelled and is never asked for again. These let the app notice the return and retry.
import { useSyncExternalStore } from "react";

let resumeCount = 0;
const listeners = new Set<() => void>();

function resumed() {
  resumeCount++;
  listeners.forEach(listener => listener());
}

if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resumed();
  });
  // Restored from the back/forward cache.
  window.addEventListener("pageshow", e => { if (e.persisted) resumed(); });
  window.addEventListener("online", resumed);
}

/** Calls `listener` each time the app comes back to the screen or back online. */
export function onResume(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A number that goes up each time the app comes back; use it as an effect dependency to retry. */
export function useResumeCount(): number {
  return useSyncExternalStore(onResume, () => resumeCount);
}

/**
 * Reloads images that failed or never finished, e.g. cut off when the app was put away. A cache
 * buster makes the browser ask again instead of reusing the failure. React keeps the new src: it
 * only writes the attribute when the src prop itself changes.
 */
export function retryBrokenImages() {
  for (const img of Array.from(document.images)) {
    const src = img.currentSrc || img.src;
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) continue;
    const broken = img.complete ? img.naturalWidth === 0 : true;
    if (!broken) continue;

    const url = new URL(src, location.href);
    url.searchParams.set("_retry", String(Date.now()));
    img.src = url.href;
  }
}
