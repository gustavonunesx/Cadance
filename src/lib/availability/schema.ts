import { z } from 'zod';
import { MAX_DAY_MINUTES, MAX_PERIOD_MINUTES, PERIODS, STEP_MINUTES } from './constants';

const MINUTES_PER_HOUR = 60;
const STEP_HOURS = STEP_MINUTES / MINUTES_PER_HOUR;
const MAX_PERIOD_HOURS = MAX_PERIOD_MINUTES / MINUTES_PER_HOUR;
const MAX_DAY_HOURS = MAX_DAY_MINUTES / MINUTES_PER_HOUR;
/** 7 dias × 3 períodos. */
const SLOT_COUNT = 21;
/** Para o que nem tem a forma de uma rotina: não é lista, ou um item não é objeto. */
const SHAPE_ERROR = 'Rotina inválida.';

const slotSchema = z.object(
  {
    weekday: z
      .int({ error: 'Dia da semana inválido.' })
      .min(0, { error: 'Dia da semana inválido.' })
      .max(6, { error: 'Dia da semana inválido.' }),
    period: z.enum(PERIODS, { error: 'Período inválido.' }),
    hours: z
      .number({ error: 'Horas inválidas.' })
      .min(0, { error: 'As horas não podem ser negativas.' })
      .max(MAX_PERIOD_HOURS, { error: `Cada período aceita no máximo ${MAX_PERIOD_HOURS} horas.` })
      .refine((hours) => Number.isInteger(hours / STEP_HOURS), {
        error: `Use passos de ${STEP_MINUTES} minutos.`,
      }),
    isPeak: z.boolean({ error: 'Marca de pico inválida.' }),
  },
  { error: SHAPE_ERROR },
);

type Slot = z.infer<typeof slotSchema>;

function hasUniquePairs(slots: readonly Slot[]): boolean {
  return new Set(slots.map((slot) => `${slot.weekday}|${slot.period}`)).size === slots.length;
}

function daysWithinLimit(slots: readonly Slot[]): boolean {
  const hoursByDay = new Map<number, number>();
  for (const slot of slots) hoursByDay.set(slot.weekday, (hoursByDay.get(slot.weekday) ?? 0) + slot.hours);
  return [...hoursByDay.values()].every((hours) => hours <= MAX_DAY_HOURS);
}

/**
 * Valida o que a Server Action recebe do navegador: exatamente 21 pares (dia, período) únicos,
 * horas em passos de 30 min entre 0 e 12 por período e no máximo 24 por dia. A saída é um `AvailabilitySlot[]`.
 */
export const availabilitySchema = z
  .array(slotSchema, { error: SHAPE_ERROR })
  .length(SLOT_COUNT, { error: `A rotina precisa ter ${SLOT_COUNT} períodos (7 dias × 3).` })
  .refine(hasUniquePairs, { error: 'Há períodos repetidos na rotina.' })
  .refine(daysWithinLimit, { error: `Um dia não pode passar de ${MAX_DAY_HOURS} horas.` });

export type AvailabilityInput = z.infer<typeof availabilitySchema>;
