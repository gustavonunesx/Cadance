import { and, asc, eq, gte, sql } from 'drizzle-orm';
import { activities, activitySteps, executionLogs } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';
import type { ExecutionLogInput } from './schema';

export type LogExecutionResult =
  | { ok: true; duplicate: boolean }
  | { ok: false; error: 'step_not_found' | 'activity_not_active' | 'step_not_approved' | 'step_already_done' }
  /** Reenvio de uma sessão já gravada, com valores que não foram salvos. */
  | { ok: false; error: 'already_recorded'; savedMinutes: number };

/**
 * Registra uma sessão (SPEC-ATV §7): o log e a soma em `actual_minutes` da etapa, na mesma transação. Não replaneja:
 * a action revalida `/hoje` e a página recalcula (A5).
 */
export async function logExecution(
  db: Database,
  userId: string,
  input: ExecutionLogInput,
): Promise<LogExecutionResult> {
  const { stepId, sessionKey, sessionMinutes, completed, reason, note } = input;
  const ownsStep = and(eq(activitySteps.id, stepId), eq(activitySteps.userId, userId));

  return db.transaction(async (tx): Promise<LogExecutionResult> => {
    // Posse na mesma consulta que trava a linha: duas sessões da mesma etapa entram em fila (V7).
    const [step] = await tx
      .select({
        activityId: activitySteps.activityId,
        estimatedMinutes: activitySteps.estimatedMinutes,
        actualMinutes: activitySteps.actualMinutes,
        status: activitySteps.status,
        approvedAt: activitySteps.approvedAt,
      })
      .from(activitySteps)
      .where(ownsStep)
      .for('update');
    if (step === undefined) return { ok: false, error: 'step_not_found' };

    // P7: a mesma sessão de novo (toque duplo, reenvio) não muda nada. Vem antes das outras checagens para o
    // segundo "concluí" responder sucesso, e não "já concluída".
    const [seen] = await tx
      .select({ minutes: executionLogs.actualMinutes })
      .from(executionLogs)
      .where(and(eq(executionLogs.userId, userId), eq(executionLogs.sessionKey, sessionKey)));
    if (seen !== undefined) {
      // Só é sucesso se o enviado é o que está gravado: mesmos minutos e, se pediu para concluir, etapa concluída.
      const isSaved = seen.minutes === sessionMinutes && (!completed || step.status === 'concluida');
      if (isSaved) return { ok: true, duplicate: true };
      return { ok: false, error: 'already_recorded', savedMinutes: seen.minutes };
    }

    // Com o Hoje aberto em outro aparelho, a atividade pode ter sido pausada ou concluída depois de a tela carregar. Só
    // lê, sem `for update`: `saveActivityPlan` trava a atividade e depois as etapas, e travá-la aqui, com a etapa já
    // travada, inverteria a ordem e abriria caminho para um deadlock.
    const [activity] = await tx
      .select({ status: activities.status })
      .from(activities)
      .where(and(eq(activities.id, step.activityId), eq(activities.userId, userId)));
    if (activity.status !== 'ativo') return { ok: false, error: 'activity_not_active' };

    if (step.approvedAt === null || step.estimatedMinutes === null) return { ok: false, error: 'step_not_approved' };
    if (step.status === 'concluida') return { ok: false, error: 'step_already_done' };

    // P3: o que faltava pela estimativa antes desta sessão, lido aqui; nunca um valor do cliente.
    const plannedMinutes = Math.max(0, step.estimatedMinutes - step.actualMinutes);
    await tx
      .insert(executionLogs)
      .values({ stepId, userId, sessionKey, reason, note, plannedMinutes, actualMinutes: sessionMinutes });
    // A soma é feita pelo banco; o total nunca é refeito a partir dos logs.
    await tx
      .update(activitySteps)
      .set({
        actualMinutes: sql`${activitySteps.actualMinutes} + ${sessionMinutes}`,
        status: completed ? 'concluida' : 'em_andamento',
      })
      .where(ownsStep);
    return { ok: true, duplicate: false };
  });
}

type LogSample = Pick<typeof executionLogs.$inferSelect, 'stepId' | 'plannedMinutes' | 'actualMinutes' | 'loggedAt'>;

/** Os registros do usuário a partir de `since`, do mais antigo para o mais novo (formato de `ExecutionLogSample`). */
export async function listLogsSince(db: Database, userId: string, since: Date): Promise<LogSample[]> {
  return db
    .select({
      stepId: executionLogs.stepId,
      plannedMinutes: executionLogs.plannedMinutes,
      actualMinutes: executionLogs.actualMinutes,
      loggedAt: executionLogs.loggedAt,
    })
    .from(executionLogs)
    .where(and(eq(executionLogs.userId, userId), gte(executionLogs.loggedAt, since)))
    .orderBy(asc(executionLogs.loggedAt));
}
