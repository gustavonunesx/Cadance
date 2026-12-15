// Importado também por Client Components: nada de Drizzle, `env` ou servidor aqui.
import { z } from 'zod';
import { MAX_STEP_MINUTES, MIN_STEP_MINUTES } from '@/lib/activities/constants';
import { optionalText } from '@/lib/activities/schema';

// Os mesmos valores do CHECK `execution_logs_reason_values` (SPEC-ATV §6).
export const EXECUTION_REASONS = [
  'faltou_tempo',
  'mais_dificil_que_esperado',
  'compromisso_inesperado',
  'cansaco',
  'mudanca_prioridade',
  'outro',
] as const;

const MAX_NOTE = 500;

// COPY PROVISÓRIA — confirmar com o dono (P16).
const INVALID_RECORD = 'Registro inválido.';
const INVALID_MINUTES = `Informe de ${MIN_STEP_MINUTES} a ${MAX_STEP_MINUTES} minutos.`;

/**
 * O registro de uma sessão (SPEC-ATV §7). Chaves a mais são descartadas: o usuário e o tempo planejado nunca vêm do
 * cliente.
 */
export const executionLogSchema = z.object(
  {
    stepId: z.uuid({ error: 'Etapa inválida.' }),
    /** Gerada no cliente ao abrir o registro; repetida, a sessão não soma de novo (P7). */
    sessionKey: z.uuid({ error: INVALID_RECORD }),
    sessionMinutes: z
      .int({ error: INVALID_MINUTES })
      .min(MIN_STEP_MINUTES, { error: INVALID_MINUTES })
      .max(MAX_STEP_MINUTES, { error: INVALID_MINUTES }),
    completed: z.boolean({ error: INVALID_RECORD }),
    reason: z.enum(EXECUTION_REASONS, { error: 'Motivo inválido.' }).nullable(),
    note: optionalText(MAX_NOTE, 'Nota inválida.', `A nota aceita até ${MAX_NOTE} caracteres.`),
  },
  { error: INVALID_RECORD },
);

export type ExecutionLogInput = z.output<typeof executionLogSchema>;
