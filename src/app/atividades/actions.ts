'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { insertActivityWithProposal } from '@/lib/activities/queries';
import { newActivitySchema } from '@/lib/activities/schema';
import { getProposalRequester, proposeActivityPlan } from '@/lib/ai';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { describeDbError } from '@/lib/db/describeDbError';
import type { ActionResult } from '../settleAction';

const SAVE_ERROR = 'Não foi possível salvar a atividade agora. Tente de novo.'; // COPY PROVISÓRIA (P16)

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
