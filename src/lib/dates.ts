/** Fuso que define "hoje" (P1). O servidor roda em UTC; o dono está no Brasil. */
export const APP_TIME_ZONE = 'America/Sao_Paulo';

/** 'YYYY-MM-DD' do instante no fuso dado (por partes: não depende do padrão de data do idioma). */
export function dateInTimeZone(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** 0=domingo ... 6=sábado, de uma data 'YYYY-MM-DD'. A mesma conta do scheduler, que não exporta a dele. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** '2026-12-20' -> '20/12'. */
export function formatDayMonth(date: string): string {
  const [, month, day] = date.split('-');
  return `${day}/${month}`;
}
