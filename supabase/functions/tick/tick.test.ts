import { describe, expect, it } from "vitest";
import { planSuccessors, RecurringTaskRow } from "./recurrences.ts";
import { formatDue, formatRemaining, reminderMessages, ReminderRow, successorMessage } from "./messages.ts";

const WARSAW = "Europe/Warsaw";
const USER = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

const recurring = (overrides: Partial<RecurringTaskRow> = {}): RecurringTaskRow => ({
  id: 1,
  user_id: USER,
  title: "Weekly boss",
  // 2026-12-01 18:00 and 2026-12-03 22:00 in Warsaw (UTC+1)
  created_at: "2026-12-01T17:00:00.123456+00:00",
  due_datetime: "2026-12-03T21:00:00+00:00",
  recurrence_type: "days",
  recurrence_value: 7,
  genre: { name: "HSR" },
  ...overrides,
});

describe("planSuccessors", () => {
  const zones = new Map([[USER, WARSAW]]);

  it("plans nothing before the next period starts", () => {
    expect(planSuccessors([recurring()], zones, new Date("2026-12-08T16:59:00Z"))).toEqual([]);
  });

  it("plans the next period once it has started, in the user's timezone", () => {
    const [plan] = planSuccessors([recurring()], zones, new Date("2026-12-08T17:00:00Z"));
    expect(plan).toEqual({
      taskId: 1,
      userId: USER,
      title: "Weekly boss",
      genreName: "HSR",
      timeZone: WARSAW,
      expectedCreatedAt: "2026-12-01T17:00:00.123456+00:00",
      createdAt: "2026-12-08T17:00:00.000Z",
      dueDatetime: "2026-12-10T21:00:00.000Z",
    });
  });

  it("keeps the local time across a DST change", () => {
    // Weekly at 18:00 Warsaw time: 17:00 UTC in winter, 16:00 UTC in summer.
    const [plan] = planSuccessors(
      [recurring({ created_at: "2026-03-25T17:00:00+00:00", due_datetime: null })],
      zones,
      new Date("2026-04-02T00:00:00Z"),
    );
    expect(plan.createdAt).toBe("2026-04-01T16:00:00.000Z");
    expect(plan.dueDatetime).toBeNull();
  });

  it("falls back to UTC without a usable timezone", () => {
    const [plan] = planSuccessors([recurring()], new Map(), new Date("2026-12-08T17:00:00Z"));
    expect(plan.timeZone).toBe("UTC");
    expect(plan.createdAt).toBe("2026-12-08T17:00:00.000Z");
  });

  it("skips tasks with an invalid recurrence", () => {
    expect(planSuccessors([recurring({ recurrence_value: 0 })], zones, new Date("2027-01-01T00:00:00Z"))).toEqual([]);
  });
});

describe("successorMessage", () => {
  it("names the genre and the local due time", () => {
    const [plan] = planSuccessors([recurring()], new Map([[USER, WARSAW]]), new Date("2026-12-08T17:00:00Z"));
    expect(successorMessage(plan, 42)).toMatchObject({
      title: "Task created for HSR",
      body: "Weekly boss | Due: 2026-12-10 22:00",
      tag: "task-created-42",
    });
  });
});

describe("formatting", () => {
  it("rounds the remaining time up to the minute", () => {
    expect(formatRemaining(6 * 3600_000)).toBe("6 h");
    expect(formatRemaining(6 * 3600_000 - 20_000)).toBe("6 h");
    expect(formatRemaining(90 * 60_000)).toBe("1 h 30 min");
    expect(formatRemaining(45 * 60_000)).toBe("45 min");
    expect(formatRemaining(10_000)).toBe("1 min");
  });

  it("shows the weekday when the due time isn't today (local)", () => {
    const now = new Date("2026-12-10T12:00:00Z"); // Thursday
    expect(formatDue(new Date("2026-12-10T17:30:00Z"), now, WARSAW)).toBe("18:30");
    // 23:30 UTC is already Friday in Warsaw
    expect(formatDue(new Date("2026-12-10T23:30:00Z"), now, WARSAW)).toBe("Fri 00:30");
  });
});

describe("reminderMessages", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const row = (overrides: Partial<ReminderRow>): ReminderRow => ({
    task_id: 1,
    user_id: USER,
    title: "Daily",
    genre_name: "GI",
    due_datetime: "2026-12-10T18:00:00+00:00",
    threshold_hours: 6,
    timezone: WARSAW,
    ...overrides,
  });

  it("sends one task as its own reminder", () => {
    expect(reminderMessages([row({})], now)).toEqual([{
      userId: USER,
      title: "⏰ [GI] Daily",
      body: "Due in 6 h (19:00)",
      tag: "reminder-1",
      topic: "reminder-1",
      url: "/",
      ttlSeconds: 6 * 3600,
    }]);
  });

  it("combines a user's tasks and lists at most three", () => {
    // Due 13:00-16:00 UTC (14:00-17:00 in Warsaw), given out of order.
    const rows = [3, 1, 4, 2].map(i => row({
      task_id: i,
      title: `Task ${i}`,
      genre_name: null,
      due_datetime: `2026-12-10T${12 + i}:00:00+00:00`,
    }));
    const [message] = reminderMessages(rows, now);
    expect(message.title).toBe("⏰ 4 tasks due soon");
    expect(message.body.split("\n")).toEqual([
      "Task 1: in 1 h (14:00)",
      "Task 2: in 2 h (15:00)",
      "Task 3: in 3 h (16:00)",
      "... and 1 more",
    ]);
    expect(message.tag).toBe("reminders");
    expect(message.topic).toBeUndefined();
    expect(message.ttlSeconds).toBe(3600);
  });

  it("names an untitled task", () => {
    const [message] = reminderMessages([row({ title: "  ", genre_name: null })], now);
    expect(message.title).toBe("⏰ Untitled");
  });

  it("sends each user their own reminder", () => {
    const other = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    const messages = reminderMessages([row({}), row({ task_id: 2, user_id: other, timezone: "UTC" })], now);
    expect(messages.map(m => [m.userId, m.body])).toEqual([
      [USER, "Due in 6 h (19:00)"],
      [other, "Due in 6 h (18:00)"],
    ]);
  });
});
