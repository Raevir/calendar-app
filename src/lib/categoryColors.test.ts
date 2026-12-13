import { describe, expect, it } from "vitest";
import { GRADIENT_COLORS, SOLID_COLORS, colorDistance, colorEnds, nextUnusedColor } from "./categoryColors";

describe("palette", () => {
  it("has solid colours that all look different", () => {
    SOLID_COLORS.forEach((a, i) => SOLID_COLORS.slice(i + 1).forEach(b => {
      expect(colorDistance(a, b), `${a} ${b}`).toBeGreaterThan(0.125);
    }));
  });

  it("has every gradient once, whichever way round", () => {
    const pairs = GRADIENT_COLORS.map(c => colorEnds(c).sort().join());
    expect(new Set(pairs).size).toBe(GRADIENT_COLORS.length);
  });
});

describe("nextUnusedColor", () => {
  it("skips used colours and ones that look like them", () => {
    expect(nextUnusedColor([])).toBe(SOLID_COLORS[0]);
    expect(nextUnusedColor(["#9E9E9E", "#175ffa"])).toBe(SOLID_COLORS[2]);
  });

  it("goes on from the current colour, and around", () => {
    expect(nextUnusedColor([], SOLID_COLORS[3])).toBe(SOLID_COLORS[4]);
    expect(nextUnusedColor([], GRADIENT_COLORS[GRADIENT_COLORS.length - 1])).toBe(SOLID_COLORS[0]);
  });

  it("gives gradients once the solid colours are used, then nothing", () => {
    expect(nextUnusedColor(SOLID_COLORS)).toBe(GRADIENT_COLORS[0]);
    expect(nextUnusedColor([...SOLID_COLORS, ...GRADIENT_COLORS])).toBeNull();
  });
});
