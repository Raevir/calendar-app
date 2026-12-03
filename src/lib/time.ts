// Datetime conventions:
// - The backend sends and receives UTC datetimes as ISO 8601 strings with a `Z`
//   (e.g. "2026-12-03T10:00:00Z"). `new Date(iso)` parses them unambiguously.
// - Local time is used only for display and for <input type="datetime-local"> values.

const pad = (n: number) => String(n).padStart(2, '0');

/** Parses a UTC ISO string from the backend. */
export function parseUtc(isoUtc: string): Date {
  return new Date(isoUtc);
}

/** Converts a Date to the ISO UTC string the backend expects. */
export function toApi(date: Date): string {
  return date.toISOString();
}

/** A Date as local "YYYY-MM-DD HH:mm" (24-hour), the format used by date fields. */
export function formatLocalDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Parses local "YYYY-MM-DD HH:mm" (24-hour; a "T" separator is accepted too).
 * Returns null for anything else, including dates that don't exist (2026-02-30, 25:00).
 */
export function parseLocalDateTime(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hours, minutes] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day, hours, minutes);
  const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    && date.getHours() === hours && date.getMinutes() === minutes;
  return valid ? date : null;
}

/** Formats a UTC ISO string as local date and time; the year is shown only if it isn't this year. */
export function formatDisplay(isoUtc: string): string {
  if (!isoUtc) return 'No datetime';
  const date = parseUtc(isoUtc);
  return date.toLocaleString(undefined, {
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** Time between a UTC ISO string and `nowMs`, e.g. "2d 3h", "4h 10m", "5m". */
export function getRelativeTime(isoUtc: string, nowMs: number): string {
  const diffMs = parseUtc(isoUtc).getTime() - nowMs;
  const totalMinutes = Math.floor(Math.abs(diffMs) / (1000 * 60));

  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** Local calendar day of a Date, as "YYYY-MM-DD". */
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
