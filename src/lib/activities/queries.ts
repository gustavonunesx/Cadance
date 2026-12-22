import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { activities, activitySteps } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';
import type { ActivityPlan, NewActivity } from './schema';
import type { ActivityProposal, ActivityStatus, ActivityWithSteps } from './types';

// Os campos de `ActivityWithSteps` e `StepRecord`, e só eles: `user_id` não sai das leituras.
const activityFields = {
  id: activities.id,
  title: activities.title,
  description: activities.description,
  category: activities.category,
  clientLabel: activities.clientLabel,
  deadline: activities.deadline,
  priority: activities.priority,
  status: activities.status,
  aiJustification: activities.aiJustification,
  createdAt: activities.createdAt,
  planSavedAt: activities.planSavedAt,
};

const stepFields = {
  id: activitySteps.id,
  activityId: activitySteps.activityId,
  orderIndex: activitySteps.orderIndex,
  title: activitySteps.title,
  estimatedMinutes: activitySteps.estimatedMinutes,
  actualMinutes: activitySteps.actualMinutes,
  difficulty: activitySteps.difficulty,
  status: activitySteps.status,
  needsClarification: activitySteps.needsClarification,
  confidence: activitySteps.confidence,
  approvedAt: activitySteps.approvedAt,
};

/** A atividade com esse id **e** desse usuário: a posse vai na própria consulta. */
function ownedActivity(userId: string, activityId: string): SQL | undefined {
  return and(eq(activities.id, activityId), eq(activities.userId, userId));
}

/** Cadastro (A7): a atividade e as etapas propostas, nenhuma aprovada, numa transação. Devolve o id da atividade. */
export async function insertActivityWithProposal(
  db: Database,
  userId: string,
  activity: NewActivity,
  proposal: ActivityProposal,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(activities)
      .values({ ...activity, userId, aiJustification: proposal.justification })
      .returning({ id: activities.id });
    await tx.insert(activitySteps).values(
      proposal.steps.map((step, index) => ({
        activityId: created.id,
        userId,
        orderIndex: index,
        title: step.title,
        estimatedMinutes: step.estimatedMinutes,
        difficulty: step.difficulty,
        confidence: step.confidence,
        needsClarification: step.estimatedMinutes === null,
      })),
    );
    return created.id;
  });
}

/** Todas as atividades do usuário, da mais antiga para a mais nova, cada uma com as etapas em ordem. */
export async function listActivitiesWithSteps(db: Database, userId: string): Promise<ActivityWithSteps[]> {
  const found = await db
    .select(activityFields)
    .from(activities)
    .where(eq(activities.userId, userId))
    .orderBy(asc(activities.createdAt));
  const steps = await db
    .select(stepFields)
    .from(activitySteps)
    .where(eq(activitySteps.userId, userId))
    .orderBy(asc(activitySteps.orderIndex));
  return found.map((activity) => ({ ...activity, steps: steps.filter((step) => step.activityId === activity.id) }));
}

/** `null` quando a atividade não existe ou é de outro usuário. */
export async function getActivityWithSteps(
  db: Database,
  userId: string,
  activityId: string,
): Promise<ActivityWithSteps | null> {
  const [activity] = await db.select(activityFields).from(activities).where(ownedActivity(userId, activityId));
  if (activity === undefined) return null;
  const steps = await db
    .select(stepFields)
    .from(activitySteps)
    .where(and(eq(activitySteps.activityId, activityId), eq(activitySteps.userId, userId)))
    .orderBy(asc(activitySteps.orderIndex));
  return { ...activity, steps };
}

export type SavePlanResult =
  | { ok: true }
  | { ok: false; error: 'activity_not_found' | 'plan_outdated' | 'step_not_found' | 'step_has_execution' };

/**
 * Grava o plano aprovado (A8): prioridade, prazo e as etapas na ordem dada. Posse conferida na mesma transação que
 * grava; qualquer recusa acontece antes da primeira escrita, então nada é gravado pela metade.
 *
 * O que a tela manda em `loadedStepIds`: os ids de **todas** as etapas que a atividade tinha quando o formulário foi
 * carregado, inclusive as que o dono removeu no rascunho, guardados junto com o rascunho (e não relidos de props mais
 * novas). Etapa no banco fora dessa lista foi criada depois, por exemplo em outro aparelho: `plan_outdated`, em vez de
 * apagá-la. Etapa nova vai com `id: null` e só ganha id no banco, então depois de salvar a tela recarrega os ids
 * (rascunho e lista); sem isso, o próximo salvamento volta `plan_outdated`.
 */
export async function saveActivityPlan(
  db: Database,
  userId: string,
  activityId: string,
  plan: ActivityPlan,
): Promise<SavePlanResult> {
  return db.transaction(async (tx): Promise<SavePlanResult> => {
    const ownsActivity = ownedActivity(userId, activityId);
    const [owned] = await tx.select({ id: activities.id }).from(activities).where(ownsActivity).for('update');
    if (owned === undefined) return { ok: false, error: 'activity_not_found' };

    // As etapas também ficam travadas até o fim: um registro de execução que chegasse entre esta leitura e a
    // remoção abaixo perderia o log junto com a etapa (P14).
    const current = await tx
      .select({
        id: activitySteps.id,
        actualMinutes: activitySteps.actualMinutes,
        status: activitySteps.status,
        approvedAt: activitySteps.approvedAt,
      })
      .from(activitySteps)
      .where(and(eq(activitySteps.activityId, activityId), eq(activitySteps.userId, userId)))
      .for('update');
    // Antes das outras recusas: quem não conhece a etapa não pode nem apagá-la nem ouvir que ela tem tempo registrado.
    const loadedIds = new Set(plan.loadedStepIds);
    if (current.some((step) => !loadedIds.has(step.id))) return { ok: false, error: 'plan_outdated' };
    const currentById = new Map(current.map((step) => [step.id, step]));
    const keptIds = new Set(plan.steps.flatMap((step) => (step.id === null ? [] : [step.id])));
    if ([...keptIds].some((id) => !currentById.has(id))) return { ok: false, error: 'step_not_found' };
    const removed = current.filter((step) => !keptIds.has(step.id));
    // P14: apagar etapa com tempo registrado levaria os logs dela junto.
    if (removed.some((step) => step.actualMinutes > 0 || step.status !== 'pendente')) {
      return { ok: false, error: 'step_has_execution' };
    }

    const now = new Date();
    await tx
      .update(activities)
      .set({ priority: plan.priority, deadline: plan.deadline, planSavedAt: now })
      .where(ownsActivity);
    if (removed.length > 0) {
      const removedIds = removed.map((step) => step.id);
      await tx
        .delete(activitySteps)
        .where(and(eq(activitySteps.userId, userId), inArray(activitySteps.id, removedIds)));
    }
    for (const [index, step] of plan.steps.entries()) {
      const previous = step.id === null ? undefined : currentById.get(step.id);
      const values = {
        orderIndex: index,
        title: step.title,
        estimatedMinutes: step.estimatedMinutes,
        needsClarification: step.estimatedMinutes === null,
        // Aprovada continua com a data da primeira aprovação; desmarcada sai do scheduler.
        approvedAt: step.approved ? (previous?.approvedAt ?? now) : null,
      };
      if (step.id === null) {
        await tx.insert(activitySteps).values({ ...values, activityId, userId });
      } else {
        await tx
          .update(activitySteps)
          .set(values)
          .where(and(eq(activitySteps.id, step.id), eq(activitySteps.userId, userId)));
      }
    }
    return { ok: true };
  });
}

/**
 * "Concluir etapa" na revisão, sem registrar tempo: é a saída da etapa cujo tempo já chegou à estimativa, que some do
 * Hoje sem estar concluída. `false` quando a etapa não é desse usuário e dessa atividade, ou não está aprovada.
 * Repetir não é erro.
 */
export async function setStepDone(db: Database, userId: string, activityId: string, stepId: string): Promise<boolean> {
  const updated = await db
    .update(activitySteps)
    .set({ status: 'concluida' })
    .where(
      and(
        eq(activitySteps.id, stepId),
        eq(activitySteps.activityId, activityId),
        eq(activitySteps.userId, userId),
        isNotNull(activitySteps.approvedAt),
      ),
    )
    .returning({ id: activitySteps.id });
  return updated.length > 0;
}

/** Pausar, retomar e concluir. `false` quando a atividade não existe ou é de outro usuário. */
export async function setActivityStatus(
  db: Database,
  userId: string,
  activityId: string,
  status: ActivityStatus,
): Promise<boolean> {
  const updated = await db
    .update(activities)
    .set({ status })
    .where(ownedActivity(userId, activityId))
    .returning({ id: activities.id });
  return updated.length > 0;
}

/**
 * "Excluir atividade": apaga a atividade e, em cascata pelas chaves estrangeiras, as etapas e os registros de execução
 * delas (o gatilho append-only deixa passar o DELETE que vem da cascata). `false` quando a atividade não existe ou é de
 * outro usuário.
 */
export async function deleteActivity(db: Database, userId: string, activityId: string): Promise<boolean> {
  const deleted = await db.delete(activities).where(ownedActivity(userId, activityId)).returning({ id: activities.id });
  return deleted.length > 0;
}
