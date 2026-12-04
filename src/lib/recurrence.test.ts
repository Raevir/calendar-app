import { describe, expect, it } from "vitest";
import { nextOccurrence, previewNextTask } from "./recurrence";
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

describe("nextOccurrence", () => {
  it("is the first start after now", () => {
    expect(nextOccurrence(recurring(), local(2026, 1, 20).getTime())).toEqual(local(2026, 1, 22, 10));
    expect(nextOccurrence(recurring(), local(2026, 1, 8, 10).getTime())).toEqual(local(2026, 1, 15, 10));
  });
});
