import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { PERIODS, WEEKDAYS } from './constants';

/** Linha da tabela `availability`, sem `id` nem `user_id` (esse vem da sessão, nunca do formulário). */
export interface AvailabilityRow {
  weekday: number;
  period: Period;
  hours: number;
  isPeak: boolean;
}

function keyOf(weekday: number, period: Period): string {
  return `${weekday}|${period}`;
}

/**
 * Sempre devolve os 21 slots, de domingo (0) a sábado (6) e de manhã a noite, sem depender da ordem
 * das linhas (um `order by period` alfabético daria manhã, noite, tarde). Linha ausente vira 0 h, sem pico.
 */
export function rowsToSlots(rows: readonly AvailabilityRow[]): AvailabilitySlot[] {
  const byKey = new Map(rows.map((row) => [keyOf(row.weekday, row.period), row] as const));
  return WEEKDAYS.flatMap((weekday) =>
    PERIODS.map((period) => {
      const row = byKey.get(keyOf(weekday, period));
      return { weekday, period, hours: row?.hours ?? 0, isPeak: row?.isPeak ?? false };
    }),
  );
}

/** O inverso de `rowsToSlots`, sem `user_id`. */
export function slotsToRows(slots: readonly AvailabilitySlot[]): AvailabilityRow[] {
  return slots.map(({ weekday, period, hours, isPeak }) => ({ weekday, period, hours, isPeak }));
}
