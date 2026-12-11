'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { describeDbError } from '@/lib/db/describeDbError';
import { logExecution } from '@/lib/execution/queries';
import type { LogExecutionResult } from '@/lib/execution/queries';
import { executionLogSchema } from '@/lib/execution/schema';
import type { ActionResult } from '../settleAction';

// COPY PROVISÓRIA — confirmar com o dono (P16).
const SAVE_ERROR = 'Não foi possível registrar agora. Tente de novo.';
const REFUSALS: Record<Extract<LogExecutionResult, { ok: false }>['error'], string> = {
  step_not_found: 'Etapa não encontrada.',
  step_not_approved: 'Esta etapa ainda não foi aprovada.',
  step_already_done: 'Esta etapa já foi concluída.',
};

/** `payload` chega do navegador: só vira dado depois do schema. */
export async function registerExecution(payload: unknown): Promise<ActionResult> {
  const { userId } = await requireUser();

  const parsed = executionLogSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  let result: LogExecutionResult;
  try {
    result = await logExecution(db, userId, parsed.data);
  } catch (error) {
    console.error('[hoje] falha ao registrar a execução:', describeDbError(error));
    return { ok: false, message: SAVE_ERROR };
  }
  // Recusa não redesenha nada: a tela mantém o que foi digitado, junto com o motivo.
  if (!result.ok) return { ok: false, message: REFUSALS[result.error] };

  // A página recalcula o plano ao ser redesenhada (A5). Sessão repetida também passa aqui: a resposta da primeira pode
  // ter se perdido no caminho, e a tela ainda mostra o dia antigo.
  revalidatePath('/hoje');
  revalidatePath('/atividades');
  return { ok: true };
}
