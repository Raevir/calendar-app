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
  if (!utcDateTime) return 'No due date';
  const date = new Date(utcDateTime + ' UTC');
  return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
  });
};

export function getRelativeTime(utcDateTime: string, nowMs: number): string {
  const due = new Date(utcDateTime + ' UTC');
  const now = new Date(nowMs);
  
  const nowDate = new Date(now);
  nowDate.setHours(0, 0, 0, 0);
  const dueDate = new Date(due);
  dueDate.setHours(0, 0, 0, 0);
  
  const dayDiff = Math.round((dueDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60 * 24));
  
  const dueTime = due.getHours() * 60 + due.getMinutes();
  const nowTime = now.getHours() * 60 + now.getMinutes();
  
  let totalMinutes = dueTime - nowTime;
  let finalDays = dayDiff;
  
  if (totalMinutes < 0) {
    finalDays -= 1;
    totalMinutes += 24 * 60;
  }
  
  const absDays = Math.abs(finalDays);
  const absHours = Math.floor(Math.abs(totalMinutes) / 60);
  const absMinutes = Math.abs(totalMinutes) % 60;
  
  if (due < now) {
    // Overdue
    if (absDays > 0) return `Overdue by ${absDays}d ${absHours}h`;
    if (absHours > 0) return `Overdue by ${absHours}h ${absMinutes}m`;
    return `Overdue by ${absMinutes}m`;
  } else {
    // Due in future
    if (absDays > 0) return `Due in ${absDays}d ${absHours}h`;
    if (absHours > 0) return `Due in ${absHours}h ${absMinutes}m`;
    return `Due in ${absMinutes}m`;
  }
}

export function dateKey(d: Date) {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
