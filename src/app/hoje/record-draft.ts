import type { z } from 'zod';
import { MIN_STEP_MINUTES } from '@/lib/activities/constants';
import type { EXECUTION_REASONS, executionLogSchema } from '@/lib/execution/schema';

/** O rascunho do registro de uma sessão e as contas do cronômetro (puro, sem React). */

export type ExecutionReason = (typeof EXECUTION_REASONS)[number];

// COPY PROVISÓRIA — confirmar com o dono (P16).
/** Fechar e reabrir o registro gera outra chave de sessão (P7) e somaria de novo. */
export const RETRY_HINT = 'Toque em Registrar de novo, sem fechar este formulário: reenviar não conta duas vezes.';
/** O envio ficou sem resposta: a sessão pode ou não ter sido gravada. */
export const UNANSWERED_MESSAGE = `Não veio a confirmação do registro. Confira sua conexão. ${RETRY_HINT}`;

/** `mm:ss`; passando de uma hora, os minutos continuam contando. */
export function formatClock(elapsedMs: number): string {
  const seconds = Math.floor(elapsedMs / 1000);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

/** Os minutos que o registro sugere a partir do cronômetro. */
export function toSessionMinutes(elapsedMs: number): number {
  return Math.max(MIN_STEP_MINUTES, Math.round(elapsedMs / 60_000));
}

export interface RecordDraft {
  /** O texto do campo. */
  minutes: string;
  completed: boolean;
  reason: ExecutionReason | null;
  note: string;
}

/** O que vai para a action, ainda por validar: minutos em branco ou que não são número o schema recusa. */
export function toLogPayload(
  stepId: string,
  sessionKey: string,
  { minutes, completed, reason, note }: RecordDraft,
): z.input<typeof executionLogSchema> {
  return {
    stepId,
    sessionKey,
    sessionMinutes: Number(minutes),
    completed,
    reason,
    note: note.trim() === '' ? null : note,
  };
}
