import type { TodayBlock, TodayPeriod } from '@/lib/planning';

/** Os números do cartão "Folga do dia": a soma dos períodos de hoje (puro, sem React). */
export interface DaySummary {
  /** Minutos livres do dia, somando os períodos. */
  availableMinutes: number;
  plannedMinutes: number;
  /** A folga do dia: o que está livre menos o que está planejado. */
  slackMinutes: number;
  /** Quanto do livre já está planejado, de 0 a 100 (a barra do cartão). */
  plannedPercent: number;
}

const FULL_PERCENT = 100;

export function summarizeDay(periods: readonly TodayPeriod[]): DaySummary {
  const availableMinutes = periods.reduce((sum, item) => sum + item.availableMinutes, 0);
  const plannedMinutes = periods.reduce((sum, item) => sum + item.plannedMinutes, 0);
  // Sem horas livres não há o que dividir: nada de NaN nem de Infinity na barra.
  const rawPercent = availableMinutes === 0 ? 0 : Math.round((plannedMinutes / availableMinutes) * FULL_PERCENT);

  return {
    availableMinutes,
    plannedMinutes,
    slackMinutes: availableMinutes - plannedMinutes,
    plannedPercent: Math.min(FULL_PERCENT, Math.max(0, rawPercent)),
  };
}

/**
 * A próxima etapa do dia: a primeira do primeiro período que tem bloco (os períodos já vêm em ordem cronológica). Devolve
 * o próprio objeto do bloco, e não o `stepId`: a mesma etapa pode ocupar dois períodos do mesmo dia, e só o primeiro é
 * "a próxima".
 */
export function findNextBlock(periods: readonly TodayPeriod[]): TodayBlock | null {
  return periods.find((item) => item.blocks.length > 0)?.blocks[0] ?? null;
}
