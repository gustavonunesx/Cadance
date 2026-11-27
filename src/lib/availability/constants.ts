import type { Period } from '@/lib/scheduler';

/** Períodos do dia em ordem cronológica — a mesma ordem de preenchimento do scheduler. */
export const PERIODS = ['manha', 'tarde', 'noite'] as const satisfies readonly Period[];

/** `weekday` do contrato do scheduler: 0 = domingo ... 6 = sábado. */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

// Regras da rotina em minutos (a unidade da tela). `schema.ts` as converte para horas.
/** Passo dos botões + e −. */
export const STEP_MINUTES = 30;
/** Máximo por período: 12 h. */
export const MAX_PERIOD_MINUTES = 720;
/** Máximo por dia: 24 h. */
export const MAX_DAY_MINUTES = 1440;
