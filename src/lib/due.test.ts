import { describe, expect, it } from "vitest";
import { Task } from "../types/taskTypes";
import { isDueSoon, isNear, isOverdue, isPressing } from "./due";

const now = Date.UTC(2026, 11, 10, 9), HOUR = 60 * 60 * 1000;
const due = (hours: number, more: Partial<Task> = {}): Task =>
  ({ id: 1, title: "Task", created_at: "2026-12-01T00:00:00Z", due_datetime: new Date(now + hours * HOUR).toISOString(), ...more });
const marks = (task: Task) => [isOverdue, isNear, isDueSoon, isPressing].map(is => is(task, now));

describe("how near a task is", () => {
  it("is soon within three days, and pressing within one", () => {
    expect(marks(due(80))).toEqual([false, false, false, false]);
    expect(marks(due(60))).toEqual([false, true, true, false]);
    expect(marks(due(20))).toEqual([false, true, true, true]);
    expect(marks(due(-1))).toEqual([true, false, false, true]);
  });

  it("doesn't mark a daily one until it's overdue", () => {
    const daily = { recurrence_type: "days", recurrence_value: 1 };
    expect(marks(due(20, daily))).toEqual([false, true, false, false]);
    expect(marks(due(-1, daily))).toEqual([true, false, false, true]);
    // Every other day is not every day.
    expect(marks(due(20, { ...daily, recurrence_value: 2 }))).toEqual([false, true, true, true]);
  });

  it("is nothing done, or without a date", () => {
    expect(marks(due(-1, { completed_datetime: new Date(now).toISOString() }))).toEqual([false, false, false, false]);
    expect(marks({ ...due(1), due_datetime: undefined })).toEqual([false, false, false, false]);
  });
});
