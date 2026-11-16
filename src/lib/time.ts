export function toUTC(localDateTime: string): string {
  if (!localDateTime) return '';
  const localDate = new Date(localDateTime);
  return localDate.toISOString().slice(0, 19).replace('T', ' ');
};
  
export function toLocal(utcDateTime: string): string {
  if (!utcDateTime) return '';
  const date = new Date(utcDateTime + ' UTC');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export function formatDisplay(utcDateTime: string): string {
  if (!utcDateTime) return 'No datetime';
  const date = new Date(utcDateTime + ' UTC');
  return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
  });
};

export function getRelativeTime(utcDateTime: string, nowMs: number): string {
  const due = new Date(utcDateTime + ' UTC');
  const now = new Date(nowMs);

  const diffMs = due.getTime() - now.getTime();
  const totalMinutes = Math.floor(Math.abs(diffMs) / (1000 * 60));

  const absDays = Math.floor(totalMinutes / (24 * 60));
  const absHours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const absMinutes = totalMinutes % 60;

  if (absDays > 0) return `${absDays}d ${absHours}h`;
  if (absHours > 0) return `${absHours}h ${absMinutes}m`;
  return `${absMinutes}m`;
}

export function dateTimeStatusString(utcDateTime: string, nowMs: number): string {
  const targetTime = new Date(utcDateTime + ' UTC').getTime();
  console.log("target time", targetTime)
  if (targetTime < nowMs) return 'ago';
  return '';
}

export function dateKey(d: Date) {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
