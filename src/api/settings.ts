import { currentUserId, supabase } from "../lib/supabase";
import { check } from "./errors";

/**
 * Saves this device's timezone for the server job, which applies recurrence rules and shows
 * reminder times in it. Called on every start, so the setting follows the last device used.
 */
export async function saveTimezone(): Promise<void> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!timezone) return;
  const { error } = await supabase
    .from("settings")
    .upsert({ user_id: currentUserId(), timezone, updated_at: new Date().toISOString() });
  check(error, "Failed to save your timezone");
}
