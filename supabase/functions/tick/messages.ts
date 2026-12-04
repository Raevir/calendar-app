// Notification texts, ported from the desktop app (reminders.rs and recurrences.rs). Times are
// shown in the user's timezone.
import { toZonedWallTime } from "../_shared/timezone.ts";
import { SuccessorPlan } from "./recurrences.ts";

/** One notification for all of a user's devices. */
export interface PushMessage {
  userId: string;
  title: string;
  body: string;
  /** Notifications with the same tag replace each other on the device. */
  tag: string;
  /** Page to open when the notification is tapped. */
  url: string;
  /** Drop the message if it can't be delivered within this time (e.g. the device is offline). */
  ttlSeconds: number;
  /** An undelivered message with the same topic is replaced by this one. */
  topic?: string;
}

export interface ReminderRow {
  task_id: number;
  user_id: string;
  title: string;
  genre_name: string | null;
  due_datetime: string;
  threshold_hours: number;
  timezone: string;
}

/** How many tasks a combined reminder lists by name. */
const MAX_LISTED = 3;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad = (n: number) => String(n).padStart(2, "0");

/** A notification body is not the place for an empty title. */
function taskLabel(title: string, genreName: string | null): string {
  const name = title.trim() || "Untitled";
  return genreName ? `[${genreName}] ${name}` : name;
}

/** Remaining time rounded up to the minute: `6 h`, `1 h 30 min`, `45 min`. */
export function formatRemaining(ms: number): string {
  const minutes = Math.ceil(Math.max(ms, 0) / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Local due time, with the weekday when it isn't today: `14:30`, `Tue 09:00`. */
export function formatDue(due: Date, now: Date, timeZone: string): string {
  const d = toZonedWallTime(due, timeZone);
  const today = toZonedWallTime(now, timeZone);
  const time = `${pad(d.hour)}:${pad(d.minute)}`;
  if (d.year === today.year && d.month === today.month && d.day === today.day) return time;
  return `${WEEKDAYS[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()]} ${time}`;
}

/** `2026-12-10 18:00` in the user's timezone. */
function formatDateTime(date: Date, timeZone: string): string {
  const d = toZonedWallTime(date, timeZone);
  return `${d.year}-${pad(d.month)}-${pad(d.day)} ${pad(d.hour)}:${pad(d.minute)}`;
}

/** "Task created for HSR" when the server creates the next occurrence of a recurring task. */
export function successorMessage(plan: SuccessorPlan, newTaskId: number): PushMessage {
  const name = plan.title.trim() || "Untitled";
  return {
    userId: plan.userId,
    title: plan.genreName ? `Task created for ${plan.genreName}` : "Recurring task created",
    body: plan.dueDatetime
      ? `${name} | Due: ${formatDateTime(new Date(plan.dueDatetime), plan.timeZone)}`
      : name,
    tag: `task-created-${newTaskId}`,
    url: "/",
    ttlSeconds: 60 * 60,
  };
}

/** One reminder per user: about a single task, or a list when several are due soon together. */
export function reminderMessages(rows: ReminderRow[], now: Date): PushMessage[] {
  const byUser = new Map<string, ReminderRow[]>();
  for (const row of rows) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);

  const messages: PushMessage[] = [];
  for (const [userId, tasks] of byUser) {
    tasks.sort((a, b) => a.due_datetime.localeCompare(b.due_datetime));
    const timeZone = tasks[0].timezone;
    const describe = (t: ReminderRow) => {
      const due = new Date(t.due_datetime);
      return { remaining: formatRemaining(due.getTime() - now.getTime()), at: formatDue(due, now, timeZone) };
    };
    // A reminder is pointless once the first task in it is due.
    const ttlSeconds = Math.max(60, Math.floor((new Date(tasks[0].due_datetime).getTime() - now.getTime()) / 1000));

    if (tasks.length === 1) {
      const [task] = tasks;
      const { remaining, at } = describe(task);
      messages.push({
        userId,
        title: `⏰ ${taskLabel(task.title, task.genre_name)}`,
        body: `Due in ${remaining} (${at})`,
        tag: `reminder-${task.task_id}`,
        topic: `reminder-${task.task_id}`,
        url: "/",
        ttlSeconds,
      });
      continue;
    }

    const lines = tasks.slice(0, MAX_LISTED).map(task => {
      const { remaining, at } = describe(task);
      return `${taskLabel(task.title, task.genre_name)}: in ${remaining} (${at})`;
    });
    if (tasks.length > MAX_LISTED) lines.push(`... and ${tasks.length - MAX_LISTED} more`);

    messages.push({
      userId,
      title: `⏰ ${tasks.length} tasks due soon`,
      body: lines.join("\n"),
      tag: "reminders",
      url: "/",
      ttlSeconds,
    });
  }
  return messages;
}
