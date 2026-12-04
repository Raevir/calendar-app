// Live updates: changes made on another device, or by the server (new occurrences of recurring
// tasks), replace the desktop app's `tasks-changed` event.
import { supabase } from "../lib/supabase";
import { isRecentLocalChange } from "./tasks";

export interface ChangeHandlers {
  tasks: () => void;
  categories: () => void;
  genres: () => void;
}

/** Calls the handler for each table that changed. Returns a function that stops listening. */
export function subscribeToChanges(handlers: ChangeHandlers): () => void {
  const channel = supabase
    .channel("data-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, payload => {
      const row = (payload.new && "id" in payload.new ? payload.new : payload.old) as { id?: number };
      // Skip the echo of a change made on this device: the list is already up to date, and a
      // refetch would cut short things like a completed card fading out.
      if (row?.id !== undefined && isRecentLocalChange(row.id)) return;
      handlers.tasks();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "task_categories" }, () => handlers.categories())
    .on("postgres_changes", { event: "*", schema: "public", table: "task_genres" }, () => handlers.genres())
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
