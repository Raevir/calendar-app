import { describe, expect, it } from "vitest";
import { matchesKeyword, parseKeyword } from "./search";
import { Task } from "../types/taskTypes";

const task: Task = {
  id: 1,
  title: "Daily Login",
  description: "Claim the rewards",
  created_at: "2026-12-01T08:00:00.000Z",
  category: { id: 1, name: "Leisure", color: "#000", reminder_hours: 24 },
  genre: { id: 2, name: "HSR", colors: [] },
};

const matches = (keyword: string, t: Task = task) => matchesKeyword(t, parseKeyword(keyword));

describe("parseKeyword", () => {
  it("splits words and prefixes, lowercased", () => {
    expect(parseKeyword("  Login  genre:HSR foo:bar ")).toEqual([
      { field: "any", value: "login" },
      { field: "genre", value: "hsr" },
    ]);
  });
});

describe("matchesKeyword", () => {
  it("matches every field for a plain word", () => {
    expect(matches("login")).toBe(true);
    expect(matches("rewards")).toBe(true);
    expect(matches("leis")).toBe(true);
    expect(matches("hsr")).toBe(true);
    expect(matches("nothing")).toBe(false);
  });

  it("limits prefixed words to their field", () => {
    expect(matches("title:daily")).toBe(true);
    expect(matches("title:rewards")).toBe(false);
    expect(matches("description:claim")).toBe(true);
    expect(matches("genre:hsr category:leisure")).toBe(true);
    expect(matches("category:hsr")).toBe(false);
  });

  it("needs all words to match", () => {
    expect(matches("daily hsr")).toBe(true);
    expect(matches("daily zzz")).toBe(false);
  });

  it("never matches a missing field", () => {
    const bare: Task = { id: 2, title: "Bare", created_at: task.created_at };
    expect(matches("description:", bare)).toBe(false);
    expect(matches("genre:x", bare)).toBe(false);
    expect(matches("bare", bare)).toBe(true);
  });

  it("matches everything for an empty search", () => {
    expect(matches("   ")).toBe(true);
  });
});
