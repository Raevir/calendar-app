import { describe, expect, it } from "vitest";
import { dueSummary } from "./dueSummary";
import { Task } from "../types/taskTypes";

const now = new Date(2026, 11, 10, 9, 0); // local Thursday 2026-12-10 09:00
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();
let id = 0;
const task = (title: string, due?: string, completed?: string): Task =>
  ({ id: ++id, title, created_at: at(1), due_datetime: due, completed_datetime: completed });

describe("dueSummary", () => {
  it("is null with nothing due within a week", () => {
    expect(dueSummary([task("Later", at(25)), task("No date"), task("Done", at(10), at(9))], now)).toBeNull();
  });

  it("lists overdue and due tasks, soonest first, coloured by urgency", () => {
    const summary = dueSummary([
      task("Due today", at(10, 18)),
      task("Late", at(8)),
      task("Tomorrow", at(11, 8)),
    ], now);
    expect(summary).toEqual({
      title: "📋 3 tasks need attention",
      body: "⚫ Late · overdue 1 d 21 h\n🟡 Due today · in 9 h\n🟡 Tomorrow · in 23 h",
    });
  });

  it("says 'needs' for one task", () => {
    expect(dueSummary([task("Tonight", at(10, 23))], now)!.title).toBe("📋 1 task needs attention");
  });

  it("lists at most three, with the clock beyond a day", () => {
    const summary = dueSummary([12, 15, 11, 14, 13].map(d => task(`Day ${d}`, at(d))), now)!;
    expect(summary.title).toBe("📋 5 tasks need attention");
    expect(summary.body.split("\n")).toEqual([
      "🟡 Day 11 · tomorrow 12:00",
      "🟡 Day 12 · Sat 12:00",
      "🟡 Day 13 · Sun 12:00",
      "… and 2 more",
    ]);
  });

  it("leaves out a category that notifies late until then", () => {
    const category = { id: 1, name: "Dailies", color: "#000000", reminder_hours: 6 };
    const daily = (hour: number) => ({ ...task("Daily", at(10, hour)), category });
    expect(dueSummary([daily(16)], now)).toBeNull(); // in 7 h
    expect(dueSummary([daily(15)], now)).not.toBeNull(); // in 6 h
    expect(dueSummary([daily(8)], now)).not.toBeNull(); // overdue
  });

  it("includes day 7 but not day 8", () => {
    expect(dueSummary([task("Week", at(17))], now)).not.toBeNull();
    expect(dueSummary([task("Eight days", at(18))], now)).toBeNull();
  });
});
