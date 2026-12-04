import { describe, expect, it } from "vitest";
import { dueSummary } from "./dueSummary";
import { Task } from "../types/taskTypes";

const now = new Date(2026, 11, 10, 9, 0); // local 2026-12-10 09:00
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();
let id = 0;
const task = (title: string, due?: string, completed?: string): Task =>
  ({ id: ++id, title, created_at: at(1), due_datetime: due, completed_datetime: completed });

describe("dueSummary", () => {
  it("is null with nothing due within a week", () => {
    expect(dueSummary([task("Later", at(25)), task("No date"), task("Done", at(10), at(9))], now)).toBeNull();
  });

  it("leads with overdue tasks", () => {
    const summary = dueSummary([
      task("Due today", at(10, 18)),
      task("Late", at(8)),
      task("Tomorrow", at(11, 8)),
    ], now);
    expect(summary).toEqual({
      title: "⚠️ 1 Overdue, 1 Due",
      body: "⚠️ Late (2 days overdue)\n🔴 Due today (today)\n📌 Tomorrow (tomorrow)",
    });
  });

  it("counts by calendar day, not 24-hour periods", () => {
    // 23:00 tonight is today; 01:00 tomorrow is tomorrow, though both are within a day
    expect(dueSummary([task("Tonight", at(10, 23))], now)!.title).toBe("📅 1 Tasks Due Today");
    expect(dueSummary([task("After midnight", at(11, 1))], now)!.body).toBe("📌 After midnight (tomorrow)");
  });

  it("lists at most three, soonest first", () => {
    const summary = dueSummary([12, 15, 11, 14, 13].map(d => task(`Day ${d}`, at(d))), now)!;
    expect(summary.title).toBe("📅 5 Upcoming Tasks");
    expect(summary.body.split("\n")).toEqual([
      "📌 Day 11 (tomorrow)",
      "📌 Day 12 (in 2 days)",
      "📌 Day 13 (in 3 days)",
      "... and 2 more",
    ]);
  });

  it("includes day 7 but not day 8", () => {
    expect(dueSummary([task("Week", at(17))], now)).not.toBeNull();
    expect(dueSummary([task("Eight days", at(18))], now)).toBeNull();
  });
});
