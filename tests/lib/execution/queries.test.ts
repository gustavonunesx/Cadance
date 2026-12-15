import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asc, desc, eq } from 'drizzle-orm';
import type { ActivityStatus } from '@/lib/activities/types';
import { activities, activitySteps, executionLogs } from '@/lib/db/schema';
import { listLogsSince, logExecution } from '@/lib/execution/queries';
import { EXECUTION_REASONS, executionLogSchema } from '@/lib/execution/schema';
import type { ExecutionLogInput } from '@/lib/execution/schema';
import type { ExecutionLogSample } from '@/lib/planning/checkForRisks';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

interface Owned {
  userId: string;
  stepId: string;
}

let testDb: TestDb;
let userCounter = 0;

/** Um usuário novo com uma etapa aprovada de 120 min, numa atividade ativa (ou como em `activityValues`). */
async function seedApprovedStep(
  values: Partial<typeof activitySteps.$inferInsert> = {},
  activityValues: Partial<typeof activities.$inferInsert> = {},
): Promise<Owned> {
  userCounter += 1;
  const userId = await seedUser(testDb.db, `execucao${userCounter}@teste.dev`);
  const activityId = await seedActivity(testDb.db, userId, activityValues);
  const stepId = await seedStep(testDb.db, userId, activityId, { estimatedMinutes: 120, ...values });
  return { userId, stepId };
}

/** Pausa, retoma ou conclui a (única) atividade do usuário, como os botões da revisão do plano. */
async function setStatusOf({ userId }: Owned, status: ActivityStatus): Promise<void> {
  await testDb.db.update(activities).set({ status }).where(eq(activities.userId, userId));
}

/** Uma sessão como a action a entrega, validada pelo schema (V8: o id da etapa vem do `gen_random_uuid()`). */
function session(stepId: string, values: Partial<ExecutionLogInput> = {}): ExecutionLogInput {
  return executionLogSchema.parse({
    stepId,
    sessionKey: crypto.randomUUID(),
    sessionMinutes: 30,
    completed: false,
    reason: null,
    note: null,
    ...values,
  });
}

async function readStep(stepId: string) {
  const [step] = await testDb.db
    .select({ actualMinutes: activitySteps.actualMinutes, status: activitySteps.status })
    .from(activitySteps)
    .where(eq(activitySteps.id, stepId));
  return step;
}

/** Os registros da etapa na ordem das sessões (o que falta só diminui). */
async function readLogs(stepId: string) {
  return testDb.db
    .select()
    .from(executionLogs)
    .where(eq(executionLogs.stepId, stepId))
    .orderBy(desc(executionLogs.plannedMinutes));
}

/** Um registro direto na tabela, para fixar o `loggedAt`. */
async function seedLog(owner: Owned, loggedAt: string, actualMinutes: number): Promise<void> {
  await testDb.db.insert(executionLogs).values({
    ...owner,
    sessionKey: crypto.randomUUID(),
    plannedMinutes: 60,
    actualMinutes,
    loggedAt: new Date(loggedAt),
  });
}

/** Todas as etapas e registros, de todos os usuários: prova que uma recusa não gravou nada. */
async function snapshot() {
  return {
    steps: await testDb.db.select().from(activitySteps).orderBy(asc(activitySteps.id)),
    logs: await testDb.db.select().from(executionLogs).orderBy(asc(executionLogs.id)),
  };
}

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('logExecution (Postgres em memória, migrations reais)', () => {
  it('uma parcial grava o registro da sessão, soma o tempo na etapa e a deixa em andamento', async () => {
    const { userId, stepId } = await seedApprovedStep();
    const input = session(stepId, { reason: 'cansaco', note: 'Parei no meio' });

    const result = await logExecution(testDb.db, userId, input);

    expect(result).toEqual({ ok: true, duplicate: false });
    expect(await readLogs(stepId)).toEqual([
      {
        id: expect.any(String),
        stepId,
        userId,
        sessionKey: input.sessionKey,
        reason: 'cansaco',
        note: 'Parei no meio',
        plannedMinutes: 120,
        actualMinutes: 30,
        loggedAt: expect.any(Date),
      },
    ]);
    expect(await readStep(stepId)).toEqual({ actualMinutes: 30, status: 'em_andamento' });
  });

  it('a segunda sessão soma sobre a primeira, e o planejado é o que ainda faltava (P3)', async () => {
    const { userId, stepId } = await seedApprovedStep();

    await logExecution(testDb.db, userId, session(stepId, { sessionMinutes: 30 }));
    await logExecution(testDb.db, userId, session(stepId, { sessionMinutes: 45 }));

    expect((await readLogs(stepId)).map((log) => [log.plannedMinutes, log.actualMinutes])).toEqual([
      [120, 30],
      [90, 45],
    ]);
    expect(await readStep(stepId)).toEqual({ actualMinutes: 75, status: 'em_andamento' });
  });

  it('soma sobre o total da etapa, sem refazer a conta pelos registros', async () => {
    // 50 min na etapa e nenhum registro: quem somasse os logs chegaria a 10, não a 60.
    const { userId, stepId } = await seedApprovedStep({ actualMinutes: 50, status: 'em_andamento' });

    await logExecution(testDb.db, userId, session(stepId, { sessionMinutes: 10 }));

    expect((await readLogs(stepId)).map((log) => log.plannedMinutes)).toEqual([70]);
    expect((await readStep(stepId)).actualMinutes).toBe(60);
  });

  it('passar da estimativa não conclui a etapa; só a confirmação conclui', async () => {
    const { userId, stepId } = await seedApprovedStep();

    await logExecution(testDb.db, userId, session(stepId, { sessionMinutes: 150 }));
    expect(await readStep(stepId)).toEqual({ actualMinutes: 150, status: 'em_andamento' });

    await logExecution(testDb.db, userId, session(stepId, { sessionMinutes: 10, completed: true }));
    expect(await readStep(stepId)).toEqual({ actualMinutes: 160, status: 'concluida' });
    // Já não faltava nada: o planejado da segunda é zero, nunca negativo.
    expect((await readLogs(stepId)).map((log) => log.plannedMinutes)).toEqual([120, 0]);
  });

  it.each([false, true])('a mesma sessão duas vezes soma uma vez só (concluída: %s) (P7)', async (completed) => {
    const { userId, stepId } = await seedApprovedStep();
    const input = session(stepId, { completed });

    expect(await logExecution(testDb.db, userId, input)).toEqual({ ok: true, duplicate: false });
    // Também no "concluí": o reenvio responde sucesso, e não "etapa já concluída".
    expect(await logExecution(testDb.db, userId, input)).toEqual({ ok: true, duplicate: true });
    expect(await readLogs(stepId)).toHaveLength(1);
    expect(await readStep(stepId)).toEqual({ actualMinutes: 30, status: completed ? 'concluida' : 'em_andamento' });
  });

  it.each([
    ['outros minutos', { sessionMinutes: 45 }],
    ['"concluí" com a etapa ainda aberta', { completed: true }],
  ])('reenvio com %s não é sucesso: diz o que ficou gravado e nada muda', async (_case, changes) => {
    const { userId, stepId } = await seedApprovedStep();
    const input = session(stepId);
    await logExecution(testDb.db, userId, input);
    const before = await snapshot();

    const result = await logExecution(testDb.db, userId, { ...input, ...changes });

    expect(result).toEqual({ ok: false, error: 'already_recorded', savedMinutes: 30 });
    expect(await snapshot()).toEqual(before);
  });

  it('o reenvio é comparado com a própria sessão, não com o total da etapa', async () => {
    const { userId, stepId } = await seedApprovedStep();
    const first = session(stepId);
    await logExecution(testDb.db, userId, first);
    await logExecution(testDb.db, userId, session(stepId, { sessionMinutes: 45, completed: true }));

    expect(await logExecution(testDb.db, userId, first)).toEqual({ ok: true, duplicate: true });
  });

  it('a chave de sessão de um usuário não descarta a sessão de outro', async () => {
    const ofA = await seedApprovedStep();
    const ofB = await seedApprovedStep();
    const input = session(ofA.stepId);
    await logExecution(testDb.db, ofA.userId, input);

    const result = await logExecution(testDb.db, ofB.userId, { ...input, stepId: ofB.stepId });

    expect(result).toEqual({ ok: true, duplicate: false });
    expect((await readStep(ofB.stepId)).actualMinutes).toBe(30);
  });

  it('B não registra na etapa de A, nem repetindo a sessão dela, e nada muda', async () => {
    const ofA = await seedApprovedStep();
    const ofB = await seedApprovedStep();
    const sentByA = session(ofA.stepId);
    await logExecution(testDb.db, ofA.userId, sentByA);
    const before = await snapshot();

    for (const input of [session(ofA.stepId, { completed: true }), sentByA]) {
      expect(await logExecution(testDb.db, ofB.userId, input)).toEqual({ ok: false, error: 'step_not_found' });
    }
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    ['não aprovada', { approvedAt: null }, 'step_not_approved'],
    ['já concluída', { status: 'concluida' as const }, 'step_already_done'],
  ])('recusa etapa %s e não grava nada', async (_case, values, error) => {
    const { userId, stepId } = await seedApprovedStep(values);
    const before = await snapshot();

    expect(await logExecution(testDb.db, userId, session(stepId))).toEqual({ ok: false, error });
    expect(await snapshot()).toEqual(before);
  });

  // Com o Hoje aberto em outro aparelho, a atividade pode ter sido pausada ou concluída depois de a tela carregar.
  it.each([
    ['pausada', 'pausado'],
    ['concluída', 'concluido'],
  ] as const)(
    'recusa o registro numa atividade %s: nem o log, nem a soma, nem a conclusão da etapa',
    async (_case, status) => {
      const { userId, stepId } = await seedApprovedStep({}, { status });
      const before = await snapshot();

      const result = await logExecution(testDb.db, userId, session(stepId, { completed: true }));

      expect(result).toEqual({ ok: false, error: 'activity_not_active' });
      expect(await snapshot()).toEqual(before);
    },
  );

  it('o status é lido a cada registro: pausada recusa, e ao retomar a atividade volta a gravar', async () => {
    const owner = await seedApprovedStep();
    await setStatusOf(owner, 'pausado');

    expect(await logExecution(testDb.db, owner.userId, session(owner.stepId))).toEqual({
      ok: false,
      error: 'activity_not_active',
    });

    await setStatusOf(owner, 'ativo');
    expect(await logExecution(testDb.db, owner.userId, session(owner.stepId))).toEqual({ ok: true, duplicate: false });
    expect(await readStep(owner.stepId)).toEqual({ actualMinutes: 30, status: 'em_andamento' });
  });

  it('reenviar uma sessão já gravada continua sendo sucesso depois de a atividade ser pausada', async () => {
    const owner = await seedApprovedStep();
    const input = session(owner.stepId);
    await logExecution(testDb.db, owner.userId, input);
    await setStatusOf(owner, 'pausado');
    const before = await snapshot();

    expect(await logExecution(testDb.db, owner.userId, input)).toEqual({ ok: true, duplicate: true });
    expect(await snapshot()).toEqual(before);
  });

  it('grava o registro e a soma juntos, ou nenhum dos dois', async () => {
    // Total no limite do `integer`: o registro entra, a soma estoura e a transação desfaz os dois.
    const { userId, stepId } = await seedApprovedStep({ actualMinutes: 2_147_483_640 });
    const before = await snapshot();

    await expect(logExecution(testDb.db, userId, session(stepId))).rejects.toMatchObject({
      cause: { code: '22003' },
    });
    expect(await snapshot()).toEqual(before);
  });

  it('o banco aceita todos os motivos que o schema aceita', async () => {
    const { userId, stepId } = await seedApprovedStep();

    for (const reason of EXECUTION_REASONS) await logExecution(testDb.db, userId, session(stepId, { reason }));

    const saved = (await readLogs(stepId)).map((log) => log.reason);
    expect(saved.sort()).toEqual([...EXECUTION_REASONS].sort());
  });
});

describe('listLogsSince', () => {
  it('traz só os registros do usuário a partir do instante dado, do mais antigo para o mais novo', async () => {
    const ofA = await seedApprovedStep();
    const ofB = await seedApprovedStep();
    const since = new Date('2026-12-10T12:00:00.000Z');
    // Fora de ordem de propósito: quem ordena é a consulta.
    await seedLog(ofA, '2026-12-11T09:00:00.000Z', 3);
    await seedLog(ofA, '2026-12-10T11:59:59.999Z', 1);
    await seedLog(ofA, '2026-12-10T12:00:00.000Z', 2);
    await seedLog(ofB, '2026-12-10T15:00:00.000Z', 4);

    // O tipo confere, na compilação, o formato que `checkForRisks` recebe.
    const logs: ExecutionLogSample[] = await listLogsSince(testDb.db, ofA.userId, since);

    expect(logs).toEqual([
      { stepId: ofA.stepId, plannedMinutes: 60, actualMinutes: 2, loggedAt: since },
      { stepId: ofA.stepId, plannedMinutes: 60, actualMinutes: 3, loggedAt: new Date('2026-12-11T09:00:00.000Z') },
    ]);
  });
});
