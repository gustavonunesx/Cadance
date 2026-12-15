import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asc, eq } from 'drizzle-orm';
import {
  getActivityWithSteps,
  insertActivityWithProposal,
  listActivitiesWithSteps,
  saveActivityPlan,
  setActivityStatus,
} from '@/lib/activities/queries';
import type { ActivityPlan, NewActivity } from '@/lib/activities/schema';
import type { ActivityProposal, ActivityWithSteps } from '@/lib/activities/types';
import { activities, activitySteps } from '@/lib/db/schema';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const NEW_ACTIVITY: NewActivity = {
  title: 'Estudar para a prova',
  description: 'Capítulos 1 a 3',
  category: 'estudo',
  clientLabel: null,
  deadline: '2026-12-20',
};

const PROPOSAL: ActivityProposal = {
  justification: 'Leitura antes dos exercícios.',
  steps: [
    { title: 'Ler os capítulos', estimatedMinutes: 90, difficulty: 'media', confidence: 'alta' },
    { title: 'Fazer os exercícios', estimatedMinutes: null, difficulty: 'pesada', confidence: 'baixa' },
    { title: 'Revisar', estimatedMinutes: 30, difficulty: 'leve', confidence: null },
  ],
};

let testDb: TestDb;
let userCounter = 0;

async function newUser(): Promise<string> {
  userCounter += 1;
  return seedUser(testDb.db, `atividade${userCounter}@teste.dev`);
}

/** A atividade como o dono a lê; falha o teste se não existir. */
async function read(userId: string, activityId: string): Promise<ActivityWithSteps> {
  const activity = await getActivityWithSteps(testDb.db, userId, activityId);
  if (activity === null) throw new Error('atividade não encontrada');
  return activity;
}

/** Todas as linhas de atividades e etapas, de todos os usuários: prova que uma recusa não gravou nada. */
async function snapshot() {
  return {
    activities: await testDb.db.select().from(activities).orderBy(asc(activities.id)),
    steps: await testDb.db.select().from(activitySteps).orderBy(asc(activitySteps.id)),
  };
}

/**
 * Um plano que muda prioridade e prazo, para qualquer gravação indevida aparecer. Sem `loadedStepIds`, o formulário
 * abriu só com as etapas que está mandando; quem remove etapa passa também o id dela.
 */
function plan(
  steps: ActivityPlan['steps'],
  loadedStepIds: string[] = steps.flatMap((step) => (step.id === null ? [] : [step.id])),
): ActivityPlan {
  return { priority: 'alta', deadline: '2027-01-15', loadedStepIds, steps };
}

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('cadastro e leitura de atividades (Postgres em memória, migrations reais)', () => {
  it('grava a atividade e as etapas na ordem da proposta, sem aprovar nada', async () => {
    const userId = await newUser();

    const activityId = await insertActivityWithProposal(testDb.db, userId, NEW_ACTIVITY, PROPOSAL);
    const activity = await read(userId, activityId);

    // `toEqual` do objeto inteiro: também confere que `user_id` não sai na leitura.
    expect(activity).toEqual({
      ...NEW_ACTIVITY,
      id: activityId,
      priority: 'media',
      status: 'ativo',
      aiJustification: PROPOSAL.justification,
      createdAt: expect.any(Date),
      planSavedAt: null,
      steps: PROPOSAL.steps.map((step, index) => ({
        ...step,
        id: expect.any(String),
        activityId,
        orderIndex: index,
        actualMinutes: 0,
        status: 'pendente',
        needsClarification: step.estimatedMinutes === null,
        approvedAt: null,
      })),
    });
    // V6: a data volta como texto 'YYYY-MM-DD', e o instante como `Date` válida.
    expect(activity.deadline).toBe('2026-12-20');
    expect(Number.isNaN(activity.createdAt.getTime())).toBe(false);
  });

  it('cada usuário só lê o que é seu, por data de criação e com as etapas em ordem', async () => {
    const userA = await newUser();
    const userB = await newUser();
    // Inseridas fora de ordem: quem ordena é a consulta.
    const newer = await seedActivity(testDb.db, userA, { createdAt: new Date('2026-12-02T12:00:00Z') });
    const older = await seedActivity(testDb.db, userA, { createdAt: new Date('2026-12-01T12:00:00Z') });
    await seedStep(testDb.db, userA, older, { title: 'Segunda etapa', orderIndex: 1 });
    await seedStep(testDb.db, userA, older, { title: 'Primeira etapa', orderIndex: 0 });
    await seedStep(testDb.db, userA, newer, { title: 'Única etapa' });
    const ofB = await seedActivity(testDb.db, userB);
    await seedStep(testDb.db, userB, ofB, { title: 'Etapa de B' });

    const listA = await listActivitiesWithSteps(testDb.db, userA);
    const listB = await listActivitiesWithSteps(testDb.db, userB);

    expect(listA.map((activity) => [activity.id, activity.steps.map((step) => step.title)])).toEqual([
      [older, ['Primeira etapa', 'Segunda etapa']],
      [newer, ['Única etapa']],
    ]);
    expect(listA).toEqual([await read(userA, older), await read(userA, newer)]);
    expect(listB.map((activity) => activity.id)).toEqual([ofB]);
    expect(await listActivitiesWithSteps(testDb.db, await newUser())).toEqual([]);
    expect(await getActivityWithSteps(testDb.db, userB, older)).toBeNull();
  });

  it('pausar a própria atividade devolve true; na de outro usuário devolve false e nada muda', async () => {
    const userA = await newUser();
    const userB = await newUser();
    const paused = await seedActivity(testDb.db, userA);
    const untouched = await seedActivity(testDb.db, userA);

    expect(await setActivityStatus(testDb.db, userB, paused, 'pausado')).toBe(false);
    expect((await read(userA, paused)).status).toBe('ativo');

    expect(await setActivityStatus(testDb.db, userA, paused, 'pausado')).toBe(true);
    expect((await read(userA, paused)).status).toBe('pausado');
    expect((await read(userA, untouched)).status).toBe('ativo');
  });
});

describe('saveActivityPlan', () => {
  it('aprova só as etapas marcadas e grava prioridade e prazo', async () => {
    const userId = await newUser();
    const activityId = await insertActivityWithProposal(testDb.db, userId, NEW_ACTIVITY, PROPOSAL);
    const [first, second, third] = (await read(userId, activityId)).steps;

    const result = await saveActivityPlan(
      testDb.db,
      userId,
      activityId,
      plan([
        { id: first.id, title: first.title, estimatedMinutes: 90, approved: true },
        { id: second.id, title: 'Exercícios 1 a 10', estimatedMinutes: 45, approved: true },
        { id: third.id, title: third.title, estimatedMinutes: 30, approved: false },
      ]),
    );
    const saved = await read(userId, activityId);

    expect(result).toEqual({ ok: true });
    expect(saved).toMatchObject({ priority: 'alta', deadline: '2027-01-15' });
    expect(saved.steps).toEqual([
      { ...first, approvedAt: expect.any(Date) },
      {
        ...second,
        title: 'Exercícios 1 a 10',
        estimatedMinutes: 45,
        needsClarification: false,
        approvedAt: expect.any(Date),
      },
      third,
    ]);
  });

  it('mantém a data da primeira aprovação e a apaga quando a etapa é desmarcada', async () => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const approvedAt = new Date('2026-12-01T12:00:00Z');
    const id = await seedStep(testDb.db, userId, activityId, { approvedAt });
    const step = { id, title: 'Etapa de teste', estimatedMinutes: 60 };

    await saveActivityPlan(testDb.db, userId, activityId, plan([{ ...step, approved: true }]));
    expect((await read(userId, activityId)).steps[0].approvedAt).toEqual(approvedAt);

    await saveActivityPlan(testDb.db, userId, activityId, plan([{ ...step, approved: false }]));
    expect((await read(userId, activityId)).steps[0].approvedAt).toBeNull();
  });

  it('uma etapa nova entra na posição dada e a ordem final segue a lista', async () => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const first = await seedStep(testDb.db, userId, activityId, { title: 'Primeira', orderIndex: 0 });
    const second = await seedStep(testDb.db, userId, activityId, { title: 'Segunda', orderIndex: 1 });

    const result = await saveActivityPlan(
      testDb.db,
      userId,
      activityId,
      plan([
        { id: second, title: 'Segunda', estimatedMinutes: 60, approved: true },
        { id: null, title: 'Nova', estimatedMinutes: 20, approved: true },
        { id: first, title: 'Primeira', estimatedMinutes: 60, approved: true },
        { id: null, title: 'A estimar', estimatedMinutes: null, approved: false },
      ]),
    );
    const { steps } = await read(userId, activityId);

    expect(result).toEqual({ ok: true });
    expect(steps.map((step) => [step.title, step.orderIndex])).toEqual([
      ['Segunda', 0],
      ['Nova', 1],
      ['Primeira', 2],
      ['A estimar', 3],
    ]);
    expect(steps[1]).toMatchObject({
      estimatedMinutes: 20,
      actualMinutes: 0,
      status: 'pendente',
      needsClarification: false,
      approvedAt: expect.any(Date),
    });
    expect(steps[3]).toMatchObject({ estimatedMinutes: null, needsClarification: true, approvedAt: null });
  });

  it('apaga a etapa fora da lista que nunca foi executada', async () => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const kept = await seedStep(testDb.db, userId, activityId, { orderIndex: 0 });
    const dropped = await seedStep(testDb.db, userId, activityId, { orderIndex: 1 });

    const result = await saveActivityPlan(
      testDb.db,
      userId,
      activityId,
      plan([{ id: kept, title: 'Fica', estimatedMinutes: 60, approved: true }], [kept, dropped]),
    );

    expect(result).toEqual({ ok: true });
    expect((await read(userId, activityId)).steps.map((step) => step.id)).toEqual([kept]);
  });

  it.each([
    ['com tempo registrado', { actualMinutes: 30 }],
    ['concluída', { status: 'concluida' as const }],
  ])('não remove etapa %s e não grava nada (P14)', async (_case, executed) => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const kept = await seedStep(testDb.db, userId, activityId, { orderIndex: 0 });
    const dropped = await seedStep(testDb.db, userId, activityId, { orderIndex: 1, ...executed });
    const before = await snapshot();

    const result = await saveActivityPlan(
      testDb.db,
      userId,
      activityId,
      plan([{ id: kept, title: 'Outro título', estimatedMinutes: 5, approved: false }], [kept, dropped]),
    );

    expect(result).toEqual({ ok: false, error: 'step_has_execution' });
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    ['nunca executada', {}],
    ['já com tempo registrado', { actualMinutes: 30 }],
  ])('formulário aberto antes de a etapa existir (%s): recusa como desatualizado, sem gravar', async (_case, later) => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const loaded = await seedStep(testDb.db, userId, activityId, { orderIndex: 0 });
    // Criada em outro aparelho depois que este formulário carregou: ele não a conhece, então não pode apagá-la.
    await seedStep(testDb.db, userId, activityId, { orderIndex: 1, ...later });
    const before = await snapshot();

    const result = await saveActivityPlan(
      testDb.db,
      userId,
      activityId,
      plan([{ id: loaded, title: 'Etapa de teste', estimatedMinutes: 60, approved: true }]),
    );

    expect(result).toEqual({ ok: false, error: 'plan_outdated' });
    expect(await snapshot()).toEqual(before);
  });

  it('salvar de novo sem recarregar os ids é recusado: a etapa nova não é trocada por outra', async () => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const id = await seedStep(testDb.db, userId, activityId);
    const sent = plan([
      { id, title: 'Etapa de teste', estimatedMinutes: 60, approved: true },
      { id: null, title: 'Nova', estimatedMinutes: 20, approved: true },
    ]);
    expect(await saveActivityPlan(testDb.db, userId, activityId, sent)).toEqual({ ok: true });
    const before = await snapshot();

    const result = await saveActivityPlan(testDb.db, userId, activityId, sent);

    expect(result).toEqual({ ok: false, error: 'plan_outdated' });
    expect(await snapshot()).toEqual(before);
  });

  it('B não salva plano na atividade de A', async () => {
    const userA = await newUser();
    const userB = await newUser();
    const activityA = await seedActivity(testDb.db, userA);
    const stepA = await seedStep(testDb.db, userA, activityA);
    const before = await snapshot();

    const result = await saveActivityPlan(
      testDb.db,
      userB,
      activityA,
      plan([
        { id: stepA, title: 'Alterada por B', estimatedMinutes: 5, approved: false },
        { id: null, title: 'Criada por B', estimatedMinutes: 5, approved: true },
      ]),
    );

    expect(result).toEqual({ ok: false, error: 'activity_not_found' });
    expect(await snapshot()).toEqual(before);
  });

  it.each(['outra atividade do mesmo usuário', 'outro usuário'])(
    'recusa um id de etapa de %s e não grava nada',
    async (origin) => {
      const userA = await newUser();
      const owner = origin === 'outro usuário' ? await newUser() : userA;
      const target = await seedActivity(testDb.db, userA);
      const own = await seedStep(testDb.db, userA, target);
      const foreign = await seedStep(testDb.db, owner, await seedActivity(testDb.db, owner));
      const before = await snapshot();

      const result = await saveActivityPlan(
        testDb.db,
        userA,
        target,
        plan([
          { id: own, title: 'Outro título', estimatedMinutes: 5, approved: false },
          { id: foreign, title: 'Puxada para cá', estimatedMinutes: 5, approved: false },
        ]),
      );

      expect(result).toEqual({ ok: false, error: 'step_not_found' });
      expect(await snapshot()).toEqual(before);
    },
  );
});

describe('defesas do banco, mesmo sem a validação do app', () => {
  it('recusa aprovar etapa sem estimativa, e o plano inteiro é desfeito', async () => {
    const userId = await newUser();
    const activityId = await seedActivity(testDb.db, userId);
    const id = await seedStep(testDb.db, userId, activityId, { estimatedMinutes: null, approvedAt: null });
    const violation = { cause: { code: '23514', constraint: 'etapa_aprovada_tem_estimativa' } };
    const before = await snapshot();

    await expect(
      testDb.db.update(activitySteps).set({ approvedAt: new Date() }).where(eq(activitySteps.id, id)),
    ).rejects.toMatchObject(violation);
    // O plano já tinha gravado a prioridade e o prazo quando a etapa falhou: a transação desfaz tudo.
    await expect(
      saveActivityPlan(testDb.db, userId, activityId, plan([{ id, title: 'x', estimatedMinutes: null, approved: true }])),
    ).rejects.toMatchObject(violation);
    expect(await snapshot()).toEqual(before);
  });

  it('recusa etapa de B apontando para a atividade de A (P6)', async () => {
    const userA = await newUser();
    const userB = await newUser();
    const activityA = await seedActivity(testDb.db, userA);

    await expect(seedStep(testDb.db, userB, activityA)).rejects.toMatchObject({ cause: { code: '23503' } });
  });
});
