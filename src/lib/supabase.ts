import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { trackedFetch } from "@reavir/ui";
import type { Account } from "../module/hub";

/**
 * The calendar's connection to the backend, set before anything renders:
 * - on its own (src/main.tsx): its own client, signed in through its own sign-in screen;
 * - in Rae Hub (src/module/index.tsx): the hub's client, signed in once for the whole hub.
 * Its requests are counted, so the screen can show when it's waiting for one (@reavir/ui's activity count).
 */
export let supabase: SupabaseClient;

let userId: string | null = null;

/** The standalone app's own client; signed-in sessions are kept in local storage. */
export function connectStandalone() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (see .env.example).");
  }
  supabase = createClient(url, key, { global: { fetch: trackedFetch } });
  supabase.auth.onAuthStateChange((_event, session) => {
    userId = session?.user.id ?? null;
  });
}

/** In the hub: its client and account. Cheap and idempotent, so it can run on every render. */
export function connectToHub(account: Account) {
  supabase = account.supabase;
  userId = account.user.id;
}

/** The signed-in user's id; their files live in a storage folder named after it. */
export function currentUserId(): string {
  if (!userId) throw new Error("Not signed in");
  return userId;
}
