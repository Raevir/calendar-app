// The summary the desktop app shows when it starts, worded like the server's notifications
// (src/shared/notificationText.ts, a copy of Rae Hub's supabase/functions/_shared/notificationText.ts):
//
//   📋 3 tasks need attention
//   ⚫ Submit report · overdue 2 h
//   🟠 Pay rent · in 45 min
//   🟡 Dentist · tomorrow 10:00
//
// It lists open tasks that are overdue or due within the next 7 calendar days (local time); those of a
// category that notifies late (the Dailies) only from then on.
import { Task } from "../types/taskTypes";
import { countTasks, isTooEarly, listBody, listLine, SUMMARY } from "../shared/notificationText";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Due within this many calendar days counts. */
const DAYS_AHEAD = 7;

/** Whole calendar days from `now`'s local date to `date`'s local date. */
function calendarDaysBetween(now: Date, date: Date): number {
  const startOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((startOf(date) - startOf(now)) / DAY_MS);
}

/** Null when no open task is overdue or due within the next 7 days. */
export function dueSummary(
  tasks: Task[],
  now: Date,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): { title: string; body: string } | null {
  const due = tasks
    .filter(t => t.due_datetime && !t.completed_datetime)
    .map(t => ({ title: t.title, due: new Date(t.due_datetime!), reminderHours: t.category?.reminder_hours }))
    .filter(t => calendarDaysBetween(now, t.due) <= DAYS_AHEAD && !isTooEarly(t.due, now, t.reminderHours))
    .sort((a, b) => a.due.getTime() - b.due.getTime());
  if (due.length === 0) return null;

  return {
    title: `${SUMMARY} ${countTasks(due.length)} ${due.length === 1 ? "needs" : "need"} attention`,
    body: listBody(due.map(t => listLine(t.title, t.due, now, timeZone))),
  };
}
