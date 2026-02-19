export const DEFAULT_COLOR_GRADIENT = ['#5F2B8C', '#2F58CD', '#0B2447'];
export const WARNING_COLOR_GRADIENT = ['#56C4E8', '#3B7DDD', '#7B2EDA', '#56C4E8', '#3B7DDD', '#7B2EDA'];
export const DANGER_COLOR_GRADIENT  = ['#FFC2C2', '#FF9A9A', '#FF6B6B', '#E84545', '#B22222'];

export function parseColors(colors: string[] | string | null | undefined): string[] {
  if (!colors) return DEFAULT_COLOR_GRADIENT;

  if (Array.isArray(colors)) return colors;

  try {
    const parsed = JSON.parse(colors);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    if (typeof colors === 'string' && colors.startsWith('#')) return [colors];
  }

  return DEFAULT_COLOR_GRADIENT;
}