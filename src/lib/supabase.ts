import { createClient } from "@supabase/supabase-js";
import { trackedFetch } from "./activity";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (see .env.example).");
}

/**
 * The app's only connection to the backend. Signed-in sessions are kept in local storage. Its
 * requests are counted, so the screen can show when it's waiting for one (src/lib/activity.ts).
 */
export const supabase = createClient(url, key, { global: { fetch: trackedFetch } });

let userId: string | null = null;
supabase.auth.onAuthStateChange((_event, session) => {
  userId = session?.user.id ?? null;
});

/** The signed-in user's id; their files live in a storage folder named after it. */
export function currentUserId(): string {
  if (!userId) throw new Error("Not signed in");
  return userId;
}
