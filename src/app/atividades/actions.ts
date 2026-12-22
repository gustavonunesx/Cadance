'use server';

import { revalidatePath } from 'next/cache';
import { redirect, RedirectType } from 'next/navigation';
import { z } from 'zod';
import { ACTIVITY_STATUSES } from '@/lib/activities/constants';
import {
  deleteActivity,
  insertActivityWithProposal,
  saveActivityPlan,
  setActivityStatus,
  setStepDone,
} from '@/lib/activities/queries';
import type { SavePlanResult } from '@/lib/activities/queries';
import { activityPlanSchema, newActivitySchema } from '@/lib/activities/schema';
import { getProposalRequester, proposeActivityPlan } from '@/lib/ai';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { describeDbError } from '@/lib/db/describeDbError';
import type { ActionResult } from '../settleAction';

// COPY PROVISÓRIA — confirmar com o dono (P16).
const SAVE_ERROR = 'Não foi possível salvar a atividade agora. Tente de novo.';
const UPDATE_ERROR = 'Não foi possível salvar agora. Tente de novo.';
const DELETE_ERROR = 'Não foi possível excluir agora. Tente de novo.';
const NOT_FOUND = 'Atividade não encontrada.';
const STEP_NOT_CONCLUDABLE = 'Não foi possível concluir esta etapa. Recarregue a página.';
const PLAN_ERRORS: Record<Extract<SavePlanResult, { ok: false }>['error'], string> = {
  activity_not_found: NOT_FOUND,
  plan_outdated: 'O plano mudou em outro lugar. Recarregue a página.',
  step_not_found: 'Uma das etapas não existe mais. Recarregue a página.',
  step_has_execution:
    'Etapas concluídas ou com tempo registrado não podem ser removidas; desmarque "aprovar" para tirá-las do cronograma.',
};

// Um id que não é uuid não pode ser de ninguém, e no banco viraria erro.
const activityIdSchema = z.uuid({ error: NOT_FOUND });
const stepIdSchema = z.uuid({ error: STEP_NOT_CONCLUDABLE });
const activityStatusSchema = z.enum(ACTIVITY_STATUSES, { error: 'Status inválido.' });

/** `payload` chega do navegador: só vira dado depois do schema. Sucesso redireciona para a revisão (A7). */
export async function createActivity(payload: unknown): Promise<ActionResult> {
  const { userId } = await requireUser();

  const parsed = newActivitySchema.safeParse(payload);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  // Fora de transação: a IA pode levar dezenas de segundos e o pool tem 2 conexões.
  const { title, description, category } = parsed.data;
  const outcome = await proposeActivityPlan({ title, description, category }, getProposalRequester());
  if (outcome.source === 'manual') console.warn(`[atividades] proposta manual: ${outcome.reason}`);

  let activityId: string;
  try {
    activityId = await insertActivityWithProposal(db, userId, parsed.data, outcome.proposal);
  } catch (error) {
    console.error('[atividades] falha ao gravar a atividade:', describeDbError(error));
    return { ok: false, message: SAVE_ERROR };
  }
  // Fora do `try`: o redirect é uma exceção do Next e não pode virar erro de gravação.
  revalidatePath('/atividades');
  redirect(`/atividades/${activityId}`);
}

/** A revisão, a lista e o Hoje mostram o plano: os três são redesenhados. */
function revalidateActivity(activityId: string): void {
  revalidatePath(`/atividades/${activityId}`);
  revalidatePath('/atividades');
  revalidatePath('/hoje');
}

/** "Aprovar plano" (A8), na primeira proposta e em toda mudança depois. */
export async function savePlan(activityId: unknown, payload: unknown): Promise<ActionResult> {
  const { userId } = await requireUser();

  const id = activityIdSchema.safeParse(activityId);
  if (!id.success) return { ok: false, message: id.error.issues[0].message };
  const plan = activityPlanSchema.safeParse(payload);
  if (!plan.success) return { ok: false, message: plan.error.issues[0].message };

  let result: SavePlanResult;
  try {
    result = await saveActivityPlan(db, userId, id.data, plan.data);
  } catch (error) {
    console.error('[atividades] falha ao gravar o plano:', describeDbError(error));
    return { ok: false, message: UPDATE_ERROR };
  }
  // Recusa não redesenha nada: a tela mantém o que foi digitado, junto com o motivo.
  if (!result.ok) return { ok: false, message: PLAN_ERRORS[result.error] };

  revalidateActivity(id.data);
  return { ok: true };
}

/** "Concluir etapa": não registra tempo; a confirmação é da tela. */
export async function concludeStep(activityId: unknown, stepId: unknown): Promise<ActionResult> {
  const { userId } = await requireUser();

  const id = activityIdSchema.safeParse(activityId);
  if (!id.success) return { ok: false, message: id.error.issues[0].message };
  const step = stepIdSchema.safeParse(stepId);
  if (!step.success) return { ok: false, message: step.error.issues[0].message };

  let done: boolean;
  try {
    done = await setStepDone(db, userId, id.data, step.data);
  } catch (error) {
    console.error('[atividades] falha ao concluir a etapa:', describeDbError(error));
    return { ok: false, message: UPDATE_ERROR };
  }
  if (!done) return { ok: false, message: STEP_NOT_CONCLUDABLE };

  revalidateActivity(id.data);
  return { ok: true };
}

/** Pausar, retomar e concluir; a confirmação é da tela. */
export async function changeActivityStatus(activityId: unknown, status: unknown): Promise<ActionResult> {
  const { userId } = await requireUser();

  const id = activityIdSchema.safeParse(activityId);
  if (!id.success) return { ok: false, message: id.error.issues[0].message };
  const next = activityStatusSchema.safeParse(status);
  if (!next.success) return { ok: false, message: next.error.issues[0].message };

  let found: boolean;
  try {
    found = await setActivityStatus(db, userId, id.data, next.data);
  } catch (error) {
    console.error('[atividades] falha ao mudar o status:', describeDbError(error));
    return { ok: false, message: UPDATE_ERROR };
  }
  if (!found) return { ok: false, message: NOT_FOUND };

  revalidateActivity(id.data);
  return { ok: true };
}

/** "Excluir atividade": apaga a atividade, as etapas e os registros; a confirmação é da tela. Sucesso volta à lista. */
export async function removeActivity(activityId: unknown): Promise<ActionResult> {
  const { userId } = await requireUser();

  const id = activityIdSchema.safeParse(activityId);
  if (!id.success) return { ok: false, message: id.error.issues[0].message };

  let found: boolean;
  try {
    found = await deleteActivity(db, userId, id.data);
  } catch (error) {
    console.error('[atividades] falha ao excluir a atividade:', describeDbError(error));
    return { ok: false, message: DELETE_ERROR };
  }
  if (!found) return { ok: false, message: NOT_FOUND };

  // A página dela deixou de existir: só a lista e o Hoje são redesenhados. Fora do `try`: o redirect é uma exceção do
  // Next e não pode virar erro de exclusão. `replace` (numa Server Action o padrão é `push`): o "Voltar" não leva de
  // volta a uma página que deixou de existir.
  revalidatePath('/atividades');
  revalidatePath('/hoje');
  redirect('/atividades', RedirectType.replace);
}
