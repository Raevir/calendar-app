import { describe, expect, it } from "vitest";
import { nextCopyOf, nextOccurrence, previewNextTask, startBefore } from "./recurrence";
import { Task } from "../types/taskTypes";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

const recurring = (overrides: Partial<Task> = {}): Task => ({
  id: 7,
  title: "Weekly",
  created_at: local(2026, 1, 1, 10).toISOString(),
  due_datetime: local(2026, 1, 3, 18).toISOString(),
  completed_datetime: local(2026, 1, 2, 9).toISOString(),
  recurrence_type: "days",
  recurrence_value: 7,
  ...overrides,
});

describe("previewNextTask", () => {
  it("is the next period while it hasn't started", () => {
    const preview = previewNextTask(recurring(), local(2026, 1, 5).getTime())!;
    expect(preview.id).toBe(7);
    expect(new Date(preview.created_at)).toEqual(local(2026, 1, 8, 10));
    expect(new Date(preview.due_datetime!)).toEqual(local(2026, 1, 10, 18));
    expect(preview.completed_datetime).toBeUndefined();
  });

  it("is the latest started period when the server hasn't created it yet", () => {
    const preview = previewNextTask(recurring(), local(2026, 1, 20).getTime())!;
    expect(new Date(preview.created_at)).toEqual(local(2026, 1, 15, 10));
  });

  it("is null for tasks that don't recur", () => {
    expect(previewNextTask(recurring({ recurrence_type: undefined, recurrence_value: undefined }), Date.now())).toBeNull();
  });
});

describe("nextCopyOf", () => {
  it("is the next period's start, even when it has passed", () => {
    expect(nextCopyOf(recurring())).toEqual(local(2026, 1, 8, 10));
  });

  it("is null for tasks that don't recur", () => {
    expect(nextCopyOf(recurring({ recurrence_type: undefined, recurrence_value: undefined }))).toBeNull();
  });
});

describe("startBefore", () => {
  it("counts days back, so the next copy is made at the given time", () => {
    const rule = { kind: "days", days: 42 } as const;
    const start = startBefore(rule, local(2026, 12, 28, 4));
    expect(start).toEqual(local(2026, 11, 16, 4));
    expect(nextCopyOf(recurring({ created_at: start.toISOString(), recurrence_value: 42 })))
      .toEqual(local(2026, 12, 28, 4));
  });

  it("goes back a month to the rule's day, clamped to that month", () => {
    expect(startBefore({ kind: "month", day: 31 }, local(2027, 3, 31, 9))).toEqual(local(2027, 2, 28, 9));
    expect(startBefore({ kind: "month", day: 31 }, local(2027, 2, 28, 9))).toEqual(local(2027, 1, 31, 9));
    expect(startBefore({ kind: "month", day: 5 }, local(2027, 1, 5, 9))).toEqual(local(2026, 12, 5, 9));
  });

  it("gives the start whose next copy is the given time, for monthly rules too", () => {
    for (const [day, copy] of [[31, local(2027, 2, 28, 9)], [31, local(2027, 3, 31, 9)], [15, local(2027, 1, 15, 9)]] as const) {
      const start = startBefore({ kind: "month", day }, copy);
      expect(nextCopyOf(recurring({ created_at: start.toISOString(), recurrence_type: "month", recurrence_value: day })))
        .toEqual(copy);
    }
  });
});

describe("nextOccurrence", () => {
  it("is the first start after now", () => {
    expect(nextOccurrence(recurring(), local(2026, 1, 20).getTime())).toEqual(local(2026, 1, 22, 10));
    expect(nextOccurrence(recurring(), local(2026, 1, 8, 10).getTime())).toEqual(local(2026, 1, 15, 10));
  });
});
