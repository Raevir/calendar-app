// The summary the desktop app shows when it starts ("⚠️ 2 Overdue, 1 Due"), ported from
// `check_and_notify_due_tasks` in the former src-tauri/src/notification.rs. Days are counted in
// local time: "due today" means today on the user's calendar.
import { Task } from "../types/taskTypes";

const MAX_LISTED = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole calendar days from `now`'s local date to `date`'s local date. */
function calendarDaysBetween(now: Date, date: Date): number {
  const startOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((startOf(date) - startOf(now)) / DAY_MS);
}

/** Null when no open task is overdue or due within the next 7 days. */
export function dueSummary(tasks: Task[], now: Date): { title: string; body: string } | null {
  const due = tasks
    .filter(t => t.due_datetime && !t.completed_datetime)
    .map(t => ({ title: t.title.trim() || "Untitled", days: calendarDaysBetween(now, new Date(t.due_datetime!)) }))
    .filter(t => t.days <= 7);
  if (due.length === 0) return null;

  const overdue = due.filter(t => t.days < 0).length;
  const today = due.filter(t => t.days === 0).length;
  const upcoming = due.filter(t => t.days > 0).length;

  const title = overdue > 0
    ? `⚠️ ${overdue} Overdue, ${today} Due`
    : today > 0
      ? `📅 ${today} Tasks Due Today`
      : `📅 ${upcoming} Upcoming Tasks`;

  const lines = [...due]
    .sort((a, b) => a.days - b.days)
    .slice(0, MAX_LISTED)
    .map(t => {
      const emoji = t.days < 0 ? "⚠️" : t.days === 0 ? "🔴" : "📌";
      const when = t.days < 0 ? `${-t.days} days overdue`
        : t.days === 0 ? "today"
        : t.days === 1 ? "tomorrow"
        : `in ${t.days} days`;
      return `${emoji} ${t.title} (${when})`;
    });
  if (due.length > MAX_LISTED) lines.push(`... and ${due.length - MAX_LISTED} more`);

  return { title, body: lines.join("\n") };
}
