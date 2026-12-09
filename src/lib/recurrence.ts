// Recurrence helpers for the app: the rules shared with the server job
// (src/shared/recurrenceRules.ts, a copy of Rae Hub's supabase/functions/_shared/recurrenceRules.ts),
// applied in the browser's local time.
import { Task } from "../types/taskTypes";
import { parseUtc, toApi } from "./time";
import {
  Occurrence,
  WallTime,
  compareWallTime,
  latestStartedOccurrence,
  nextOccurrenceOf,
  parseRecurrence,
} from "../shared/recurrenceRules";

const DAY_MS = 24 * 60 * 60 * 1000;

export const toWallTime = (d: Date): WallTime => ({
  year: d.getFullYear(),
  month: d.getMonth() + 1,
  day: d.getDate(),
  hour: d.getHours(),
  minute: d.getMinutes(),
  second: d.getSeconds(),
});

/** A local wall-clock time as a Date. A time skipped by a DST jump moves forward, like on the server. */
export const fromWallTime = (t: WallTime): Date =>
  new Date(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);

function currentOccurrence(task: Task): Occurrence {
  return {
    start: toWallTime(parseUtc(task.created_at)),
    due: task.due_datetime ? toWallTime(parseUtc(task.due_datetime)) : null,
  };
}

/**
 * The next time, after now, that the schedule creates a copy of a recurring task; null if it
 * doesn't recur. A period that already started is about to be created by the server (it checks
 * every minute), so it is skipped here and the following one is shown.
 */
export function nextOccurrence(task: Task, nowMs: number): Date | null {
  const rule = parseRecurrence(task.recurrence_type, task.recurrence_value);
  if (!rule || !task.created_at) return null;

  const now = toWallTime(new Date(nowMs));
  let next = nextOccurrenceOf(rule, currentOccurrence(task));
  while (compareWallTime(next.start, now) <= 0) next = nextOccurrenceOf(rule, next);
  return fromWallTime(next.start);
}

/**
 * The task a recurring task will create next (nothing is saved). The preview keeps the source
 * task's id. Null for tasks that don't recur.
 */
export function previewNextTask(task: Task, nowMs: number): Task | null {
  const rule = parseRecurrence(task.recurrence_type, task.recurrence_value);
  if (!rule || !task.created_at) return null;

  const current = currentOccurrence(task);
  // Normally the next period; if its start has already passed (the server job hasn't run yet),
  // the one that will actually be created.
  const next = latestStartedOccurrence(rule, current, toWallTime(new Date(nowMs)))
    ?? nextOccurrenceOf(rule, current);

  return {
    ...task,
    created_at: toApi(fromWallTime(next.start)),
    due_datetime: next.due ? toApi(fromWallTime(next.due)) : undefined,
    completed_datetime: undefined,
  };
}

const ordinal = (n: number) => {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suffix}`;
};

/** "every 2 days", "every day", "monthly on the 1st". */
export function describeRecurrence(task: Task): string | null {
  const value = task.recurrence_value;
  if (!value) return null;
  if (task.recurrence_type === 'days') return value === 1 ? 'every day' : `every ${value} days`;
  if (task.recurrence_type === 'month') return `monthly on the ${ordinal(value)}`;
  return null;
}

/** Short date for "next ...": weekday and time within a week, otherwise day and month. */
export function formatShortDate(date: Date, nowMs: number): string {
  const withinWeek = Math.abs(date.getTime() - nowMs) < 6 * DAY_MS;
  return withinWeek
    ? date.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    : date.toLocaleString(undefined, { day: 'numeric', month: 'short' });
}
