// Images in Supabase Storage. Every file lives in a folder named after its owner's user id:
// - `backgrounds` (private): task backgrounds, shown through signed URLs. `tasks.background_image`
//   holds the path inside the user's folder, e.g. `images/12_1733300000_<uuid>.png`.
// - `genre-icons` (public): genre icons. `task_genres.icon` holds the file name.
//
// Old background files are not deleted when a task's image changes or the task is deleted:
// recurring tasks copy the image path to the next occurrence, so a file can be shared.
import { currentUserId, supabase } from "../lib/supabase";
import { check } from "./errors";

const ICON_EXTENSIONS = [".png", ".svg", ".ico", ".webp"];

/** Signed URLs last a day; a card asks for a new one each time it is shown. */
const SIGNED_URL_SECONDS = 24 * 60 * 60;

/** Uploads a background picked in the cropper (a data URL) and returns its path for the task. */
export async function uploadBackground(taskId: number, dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const extension = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
  const path = `images/${taskId}_${Date.now()}_${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from("backgrounds")
    .upload(`${currentUserId()}/${path}`, blob, { contentType: blob.type || "image/png" });
  check(error, "Failed to upload image");
  return path;
}

export async function backgroundUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("backgrounds")
    .createSignedUrl(`${currentUserId()}/${path}`, SIGNED_URL_SECONDS);
  check(error, "Failed to load image");
  return data!.signedUrl;
}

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

/** Uploads an icon file and returns its name. An icon with the same name is kept, not replaced. */
export async function uploadIcon(file: File): Promise<string> {
  const name = file.name.replace(/[^\w.-]+/g, "_");
  if (!ICON_EXTENSIONS.some(ext => name.toLowerCase().endsWith(ext))) {
    throw new Error(`Icons must be ${ICON_EXTENSIONS.join(", ")} files`);
  }
  const { error } = await supabase.storage
    .from("genre-icons")
    .upload(`${currentUserId()}/${name}`, file, { contentType: file.type || undefined });
  check(error, "Failed to upload icon");
  return name;
}
