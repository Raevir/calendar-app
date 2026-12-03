// Recurrence helpers for display. The scheduling rules mirror src-tauri/src/recurrences.rs:
// - "days" N:  every N days after the task's start (`created_at`)
// - "month" D: on day D of each month (clamped to the month's last day), same time as the start
// Keep the two in sync if the rules change.
import { Task } from "../types/taskTypes";
import { parseUtc } from "./time";

const DAY_MS = 24 * 60 * 60 * 1000;

function clampedDate(year: number, month: number, day: number, from: Date): Date {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay), from.getHours(), from.getMinutes(), from.getSeconds());
}

function nextStart(kind: string, value: number, start: Date): Date | null {
  if (kind === 'days' && value >= 1) {
    const next = new Date(start);
    next.setDate(next.getDate() + value); // calendar days, so the local time stays the same
    return next;
  }
  if (kind === 'month' && value >= 1 && value <= 31) {
    const thisMonth = clampedDate(start.getFullYear(), start.getMonth(), value, start);
    if (start.getDate() < thisMonth.getDate()) return thisMonth;
    return clampedDate(start.getFullYear(), start.getMonth() + 1, value, start);
  }
  return null;
}

/**
 * The next time, after now, that the schedule creates a copy of a recurring task; null if it
 * doesn't recur. A period that already started is about to be created by the scheduler (it runs
 * every minute), so it is skipped here and the following one is shown.
 */
export function nextOccurrence(task: Task, nowMs: number): Date | null {
  if (!task.recurrence_type || !task.recurrence_value || !task.created_at) return null;

  let next = nextStart(task.recurrence_type, task.recurrence_value, parseUtc(task.created_at));
  for (let guard = 0; next && next.getTime() <= nowMs && guard < 10_000; guard++) {
    next = nextStart(task.recurrence_type, task.recurrence_value, next);
  }
  return next;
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
