import { describe, expect, it } from "vitest";
import { describeError, OFFLINE_MESSAGE } from "./errors";

describe("describeError", () => {
  it("drops the Error: prefix", () => {
    expect(describeError(new Error("Failed to save task: duplicate key"))).toBe("Failed to save task: duplicate key");
    expect(describeError("Error: TypeError: boom")).toBe("boom");
  });

  it("turns the browsers' network failures into one plain message", () => {
    for (const message of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
      expect(describeError(new TypeError(message))).toBe(OFFLINE_MESSAGE);
    }
    expect(describeError(new Error("Failed to load image: TypeError: Failed to fetch"))).toBe(OFFLINE_MESSAGE);
  });
});
