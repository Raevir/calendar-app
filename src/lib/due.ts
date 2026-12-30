// How near a task is to being due, for how its card and its dot look and for the hub's pet.
import { Task } from "../types/taskTypes";
import { parseRecurrence } from "../shared/recurrenceRules";
import { parseUtc } from "./time";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Due within this long is soon; within the second, the pet points the task out. */
const SOON_MS = 3 * DAY_MS, PRESSING_MS = DAY_MS;

const left = (task: Task, now: number) => (task.due_datetime && !task.completed_datetime ? parseUtc(task.due_datetime).getTime() - now : Infinity);

/** One that's there again every day: always due within a day, so that says nothing about it. */
export function isDaily(task: Task): boolean {
  const rule = parseRecurrence(task.recurrence_type, task.recurrence_value);
  return rule?.kind === "days" && rule.days === 1;
}

export const isOverdue = (task: Task, now: number) => left(task, now) < 0;
/** Due in the next few days, whatever kind of task. */
export const isNear = (task: Task, now: number) => left(task, now) >= 0 && left(task, now) <= SOON_MS;
/** The same, to be marked as urgent: not a daily one. */
export const isDueSoon = (task: Task, now: number) => isNear(task, now) && !isDaily(task);
/** Overdue, or due within a day and not a daily one. */
export const isPressing = (task: Task, now: number) => isOverdue(task, now) || (isDueSoon(task, now) && left(task, now) <= PRESSING_MS);
