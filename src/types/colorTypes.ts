export const presetColors = [
  "primary",
  "secondary",
  "success",
  "info",
  "warning",
  "error",
  "transparent",
] as const;

export type PresetColor = typeof presetColors[number];

export function isPresetColor(value: string): value is PresetColor {
  return presetColors.includes(value as PresetColor);
}
