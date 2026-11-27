const MINUTES_PER_HOUR = 60;

/** Duração no formato brasileiro do PRD: 0 -> "—", 30 -> "30 min", 60 -> "1h", 90 -> "1h30". */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '—';
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h${String(rest).padStart(2, '0')}`;
}
