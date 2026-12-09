// Module mode: the number of overdue tasks on the calendar's card and navigation entry in Rae Hub
// (host.setBadge). Counted again when the task list changes (an edit here, or a change from another
// device or the server through DataContext's live updates) and every minute, as tasks fall due.
// The hub keeps the last count after the calendar is closed. Renders nothing.
import { useEffect, useRef } from "react";
import { countOverdueTasks } from "../api/tasks";
import { useData } from "../contexts/DataContext";
import type { HostServices } from "./hub";

const RECOUNT_MS = 60_000;
/** A burst of changes (several cards completed in a row) is counted once. */
const SETTLE_MS = 800;

export function OverdueBadge({ host }: { host: HostServices }) {
  const { tasks, upcomingTasks } = useData();
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

  const recount = () => {
    countOverdueTasks()
      .then(count => host.setBadge(count > 0 ? count : null))
      .catch(() => { /* keeps the last count; tried again on the next change or minute */ });
  };

  useEffect(() => {
    clearTimeout(settle.current);
    settle.current = setTimeout(recount, SETTLE_MS);
    return () => clearTimeout(settle.current);
  }, [tasks, upcomingTasks, host]);

  useEffect(() => {
    const timer = setInterval(recount, RECOUNT_MS);
    return () => clearInterval(timer);
  }, [host]);

  return null;
}
