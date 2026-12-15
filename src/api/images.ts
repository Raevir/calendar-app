// Images in Supabase Storage. Every file lives in a folder named after its owner's user id:
// - `backgrounds` (private): task backgrounds, shown through signed URLs. `tasks.background_image`
//   holds the path inside the user's folder, e.g. `images/12_1733300000_<uuid>.webp`.
// - `genre-icons` (public): genre icons. `task_genres.icon` holds the file name.
//
// Old background files are not deleted when a task's image changes or the task is deleted:
// recurring tasks copy the image path to the next occurrence, so a file can be shared.
//
// Files are never overwritten (each upload has a new name), so they are cached for a year, and the
// service worker (src/sw.ts) keeps backgrounds and icons on the device.
import { currentUserId, supabase } from "../lib/supabase";
import { encodeIcon } from "../lib/imageEncode";
import { thumbHashOf } from "@reavir/thumbhash";
import { check } from "./errors";

const ICON_EXTENSIONS = [".png", ".svg", ".ico", ".webp"];

/** Uploaded files never change, so browsers and the CDN may keep them this long (seconds). */
const CACHE_SECONDS = String(365 * 24 * 60 * 60);

/** Signed URLs last a day... */
const SIGNED_URL_SECONDS = 24 * 60 * 60;
/** ...and are reused until this much of that is left, so the same URL (and its cached copy) serves. */
const SIGNED_URL_MIN_LEFT_MS = 6 * 60 * 60 * 1000;
/** Kept between visits, so an app start reuses yesterday's URLs instead of asking again. */
const SIGNED_URLS_STORAGE_KEY = "signed-background-urls";

/**
 * Uploads a background picked in the cropper (a data URL). Returns its path for the task, and its
 * ThumbHash, the blurred preview cards show while it loads (null if it couldn't be made).
 */
export async function uploadBackground(taskId: number, dataUrl: string): Promise<{ path: string; thumbhash: string | null }> {
  const blob = await (await fetch(dataUrl)).blob();
  const extension = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
  const path = `images/${taskId}_${Date.now()}_${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from("backgrounds")
    .upload(`${currentUserId()}/${path}`, blob, {
      contentType: blob.type || "image/png",
      cacheControl: CACHE_SECONDS,
    });
  check(error, "Failed to upload image");

  const thumbhash = await thumbHashOf(blob).catch(() => null);
  return { path, thumbhash };
}

// ---- Signed URLs ---------------------------------------------------------------------------------

interface SignedUrl { url: string; expiresAt: number }

/** Signed URLs by full storage path (`<user id>/<path>`). */
const signedUrls = new Map<string, SignedUrl>(loadSignedUrls());

function loadSignedUrls(): [string, SignedUrl][] {
  try {
    const stored = JSON.parse(localStorage.getItem(SIGNED_URLS_STORAGE_KEY) ?? "[]") as [string, SignedUrl][];
    return stored.filter(([, s]) => s.expiresAt - Date.now() > SIGNED_URL_MIN_LEFT_MS);
  } catch {
    return [];
  }
}

function saveSignedUrls() {
  try {
    localStorage.setItem(SIGNED_URLS_STORAGE_KEY, JSON.stringify([...signedUrls]));
  } catch {
    // Storage full or unavailable: URLs are just asked for again.
  }
}

/** Forgets the signed URLs, e.g. on signing out. */
export function clearSignedUrls() {
  signedUrls.clear();
  localStorage.removeItem(SIGNED_URLS_STORAGE_KEY);
}

/** Paths asked for in the same moment (every card of a list), signed together in one request. */
let pending: Map<string, { resolve: (url: string) => void; reject: (error: unknown) => void }[]> | null = null;

async function signPending() {
  const batch = pending!;
  pending = null;
  const paths = [...batch.keys()];
  try {
    const { data, error } = await supabase.storage.from("backgrounds").createSignedUrls(paths, SIGNED_URL_SECONDS);
    check(error, "Failed to load image");
    const expiresAt = Date.now() + SIGNED_URL_SECONDS * 1000;
    for (const item of data ?? []) {
      if (item.path && item.signedUrl && !item.error) signedUrls.set(item.path, { url: item.signedUrl, expiresAt });
    }
    // Drop expired ones while at it.
    for (const [path, s] of signedUrls) if (s.expiresAt <= Date.now()) signedUrls.delete(path);
    saveSignedUrls();
    for (const [path, waiting] of batch) {
      const signed = signedUrls.get(path);
      waiting.forEach(w => (signed ? w.resolve(signed.url) : w.reject(new Error("Failed to load image"))));
    }
  } catch (error) {
    batch.forEach(waiting => waiting.forEach(w => w.reject(error)));
  }
}

/** A URL to show a task background; the same one for as long as it stays valid. */
export function backgroundUrl(path: string): Promise<string> {
  const fullPath = `${currentUserId()}/${path}`;
  const cached = signedUrls.get(fullPath);
  if (cached && cached.expiresAt - Date.now() > SIGNED_URL_MIN_LEFT_MS) return Promise.resolve(cached.url);

  return new Promise((resolve, reject) => {
    if (!pending) {
      pending = new Map();
      setTimeout(signPending, 0);
    }
    pending.set(fullPath, [...(pending.get(fullPath) ?? []), { resolve, reject }]);
  });
}

// ---- Genre icons ---------------------------------------------------------------------------------

export function iconUrl(icon: string): string {
  return supabase.storage.from("genre-icons").getPublicUrl(`${currentUserId()}/${icon}`).data.publicUrl;
}

/** File names of the user's genre icons. */
export async function listIcons(): Promise<string[]> {
  const { data, error } = await supabase.storage
    .from("genre-icons")
    .list(currentUserId(), { limit: 1000, sortBy: { column: "name", order: "asc" } });
  check(error, "Failed to load icons");
  return (data ?? [])
    .map(file => file.name)
    .filter(name => ICON_EXTENSIONS.some(ext => name.toLowerCase().endsWith(ext)));
}

/**
 * Uploads an icon file, scaled down to the size icons are shown at, and returns its name. An icon
 * with the same name is kept, not replaced.
 */
export async function uploadIcon(original: File): Promise<string> {
  if (!ICON_EXTENSIONS.some(ext => original.name.toLowerCase().endsWith(ext))) {
    throw new Error(`Icons must be ${ICON_EXTENSIONS.join(", ")} files`);
  }
  const file = await encodeIcon(original);
  const name = file.name.replace(/[^\w.-]+/g, "_");
  const { error } = await supabase.storage
    .from("genre-icons")
    .upload(`${currentUserId()}/${name}`, file, { contentType: file.type || undefined, cacheControl: CACHE_SECONDS });
  check(error, "Failed to upload icon");
  return name;
}
