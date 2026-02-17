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

export function getRelativeTime(utcDateTime: string): string {
  const due = new Date(utcDateTime + ' UTC');
  const now = new Date();
  const diffMs = due.getTime() - now.getTime();
  const absMs = Math.abs(diffMs);

  const days = Math.floor(absMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((absMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((absMs % (1000 * 60 * 60)) / (1000 * 60));

  if (diffMs < 0) {
      if (days > 0) return `Overdue by ${days}d ${hours}h`;
      if (hours > 0) return `Overdue by ${hours}h ${minutes}m`;
      return `Overdue by ${minutes}m`;
  } else {
      if (days > 0) return `Due in ${days}d ${hours}h`;
      if (hours > 0) return `Due in ${hours}h ${minutes}m`;
      return `Due in ${minutes}m`;
  }
};