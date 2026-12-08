import { describe, expect, it } from "vitest";
import { parseView, viewPath } from "./views";

describe("parseView", () => {
  it("reads the four views", () => {
    expect(parseView("/")).toEqual({ mode: "grid", upcoming: false });
    expect(parseView("/upcoming")).toEqual({ mode: "grid", upcoming: true });
    expect(parseView("/calendar")).toEqual({ mode: "calendar", upcoming: false });
    expect(parseView("/calendar/upcoming")).toEqual({ mode: "calendar", upcoming: true });
  });

  it("shows the tasks for addresses it doesn't know", () => {
    expect(parseView("/task/42")).toEqual({ mode: "grid", upcoming: false });
    expect(parseView("")).toEqual({ mode: "grid", upcoming: false });
  });

  it("ignores a trailing slash", () => {
    expect(parseView("/calendar/")).toEqual({ mode: "calendar", upcoming: false });
  });
});

describe("viewPath", () => {
  it("round-trips every view", () => {
    for (const mode of ["grid", "calendar"] as const) {
      for (const upcoming of [false, true]) {
        const path = viewPath({ mode, upcoming });
        expect(parseView(path.slice("/m/calendar".length) || "/")).toEqual({ mode, upcoming });
      }
    }
  });

  it("gives the tasks the module's own address", () => {
    expect(viewPath({ mode: "grid", upcoming: false })).toBe("/m/calendar");
  });
});
