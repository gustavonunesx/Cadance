import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { MAX_DAY_MINUTES, MAX_PERIOD_MINUTES, PERIODS, STEP_MINUTES } from './constants';

/** Uma linha da grade na unidade da tela: minutos, não horas. */
export interface RoutineCell {
  weekday: number;
  period: Period;
  minutes: number;
  isPeak: boolean;
}

/** As 21 células, na ordem canônica de `rowsToSlots`. */
export type RoutineCells = readonly RoutineCell[];

const MINUTES_PER_HOUR = 60;

/** Posição na tela (0 = segunda ... 6 = domingo) -> `weekday` do contrato (0 = domingo). */
export function weekdayAtPosition(position: number): number {
  return (position + 1) % 7;
}

export function slotsToCells(slots: readonly AvailabilitySlot[]): RoutineCell[] {
  return slots.map(({ weekday, period, hours, isPeak }) => ({
    weekday,
    period,
    minutes: Math.round(hours * MINUTES_PER_HOUR),
    isPeak,
  }));
}

/** Os minutos da tela viram as horas do contrato do scheduler (múltiplos de 0,5: exatos). */
export function cellsToSlots(cells: RoutineCells): AvailabilitySlot[] {
  return cells.map(({ weekday, period, minutes, isPeak }) => ({
    weekday,
    period,
    hours: minutes / MINUTES_PER_HOUR,
    isPeak,
  }));
}

export function findCell(cells: RoutineCells, weekday: number, period: Period): RoutineCell {
  return cells[weekday * PERIODS.length + PERIODS.indexOf(period)];
}

export function dayMinutes(cells: RoutineCells, weekday: number): number {
  return cells.filter((cell) => cell.weekday === weekday).reduce((sum, cell) => sum + cell.minutes, 0);
}

export function canStepDown(cells: RoutineCells, weekday: number, period: Period): boolean {
  return findCell(cells, weekday, period).minutes - STEP_MINUTES >= 0;
}

/** Trava no máximo do período (12 h) e no máximo do dia (24 h). */
export function canStepUp(cells: RoutineCells, weekday: number, period: Period): boolean {
  const periodMinutes = findCell(cells, weekday, period).minutes;
  return (
    periodMinutes + STEP_MINUTES <= MAX_PERIOD_MINUTES &&
    dayMinutes(cells, weekday) + STEP_MINUTES <= MAX_DAY_MINUTES
  );
}

export function stepCell(
  cells: RoutineCells,
  weekday: number,
  period: Period,
  direction: 'up' | 'down',
): RoutineCells {
  const allowed = direction === 'up' ? canStepUp(cells, weekday, period) : canStepDown(cells, weekday, period);
  if (!allowed) return cells;
  const delta = direction === 'up' ? STEP_MINUTES : -STEP_MINUTES;
  return cells.map((cell) =>
    cell.weekday === weekday && cell.period === period ? { ...cell, minutes: cell.minutes + delta } : cell,
  );
}

export function togglePeak(cells: RoutineCells, weekday: number, period: Period): RoutineCells {
  return cells.map((cell) =>
    cell.weekday === weekday && cell.period === period ? { ...cell, isPeak: !cell.isPeak } : cell,
  );
}

/** Há diferença entre a grade atual e a última salva? (mesma ordem canônica nas duas) */
export function isDirty(current: RoutineCells, saved: RoutineCells): boolean {
  return current.some((cell, index) => cell.minutes !== saved[index].minutes || cell.isPeak !== saved[index].isPeak);
}

/** "Primeiro acesso": nada de minutos nem de pico (A9). */
export function isRoutineEmpty(cells: RoutineCells): boolean {
  return cells.every((cell) => cell.minutes === 0 && !cell.isPeak);
}
