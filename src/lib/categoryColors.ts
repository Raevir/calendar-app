// Category colours: one colour ("#155dfc"), or a gradient from one to another ("#155dfc,#84f616").
// The palette has enough of both for every category to get its own.

/**
 * Solid colours that stay apart at a glance, the most different ones first. Picked greedily in
 * OKLab: each is at least 0.129 from all others (two that look alike are under about 0.1 apart).
 */
export const SOLID_COLORS = [
  "#9e9e9e", "#155dfc", "#84f616", "#9e141e", "#e326f0", "#146720", "#7e12a2", "#4eedfd",
  "#37af08", "#f8495a", "#fdc010", "#f7bff1", "#305686", "#9388ff", "#b17000", "#a8568f",
  "#1e8888", "#f77dc6", "#76cf8a", "#923cf0", "#4abaf4", "#f19266", "#724d0b", "#e10195",
];

/** For when the solid ones run out: pairs of them (not the grey), each pair once. */
export const GRADIENT_COLORS = [1, 2, 3, 4, 5].flatMap(step => {
  const colors = SOLID_COLORS.slice(1);
  return colors.map((from, i) => `${from},${colors[(i + step) % colors.length]}`);
});

const PALETTE = [...SOLID_COLORS, ...GRADIENT_COLORS];

/** Closer than this (OKLab distance), two solid colours look alike. */
const ALIKE = 0.1;

/** The colour's two ends; the same one twice if it isn't a gradient. */
export function colorEnds(color: string): [string, string] {
  const [from, to = from] = color.split(",");
  return [from, to];
}

function toOklab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** How different two solid colours ("#rrggbb") look. */
export const colorDistance = (a: string, b: string) => Math.hypot(...toOklab(a).map((v, i) => v - toOklab(b)[i]));

function looksAlike(a: string, b: string): boolean {
  if (a.toLowerCase() === b.toLowerCase()) return true;
  return !a.includes(",") && !b.includes(",") && colorDistance(a, b) < ALIKE;
}

/**
 * The next palette colour that no category has, nor one like it; null if there is none left.
 * Counted from `current`, so taking each suggestion goes through all of them.
 */
export function nextUnusedColor(used: string[], current?: string): string | null {
  const start = current ? PALETTE.indexOf(current.toLowerCase()) + 1 : 0;
  const candidates = [...PALETTE.slice(start), ...PALETTE.slice(0, start)];
  return candidates.find(color => color !== current?.toLowerCase() && !used.some(u => looksAlike(u, color))) ?? null;
}
