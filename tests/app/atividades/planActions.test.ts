import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { redirect } from 'next/navigation';
import { shouldSuggestConclusion, toDraft, toPlanPayload } from '@/app/atividades/[id]/plan-review';
import { changeActivityStatus, savePlan } from '@/app/atividades/actions';
import { getActivityWithSteps } from '@/lib/activities/queries';
import type { ActivityWithSteps } from '@/lib/activities/types';
import * as schema from '@/lib/db/schema';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (sessão, cache do Next, conexão e a IA); o schema Zod, as consultas e o banco (PGlite)
// são os reais.
const wiring = vi.hoisted(() => ({
  db: undefined as unknown,
  requireUser: vi.fn<() => Promise<{ userId: string }>>(),
  revalidatePath: vi.fn<(path: string) => void>(),
}));
vi.mock('next/cache', () => ({ revalidatePath: wiring.revalidatePath }));
vi.mock('@/lib/auth', () => ({ requireUser: wiring.requireUser }));
vi.mock('@/lib/db', () => ({
  get db() {
    return wiring.db;
  },
}));
// `actions.ts` também traz o cadastro: o módulo real lê o ambiente e cria o cliente da Anthropic.
vi.mock('@/lib/ai/client', () => ({ getProposalRequester: () => null }));

// Frases fixadas de propósito: o teste prende o que a pessoa lê.
const NOT_FOUND = 'Atividade não encontrada.';
const MISSING_ESTIMATE = 'Toda etapa aprovada precisa de uma estimativa entre 1 e 480 minutos.';
const HAS_EXECUTION =
  'Etapas com tempo registrado não podem ser removidas; desmarque "aprovar" para tirá-las do cronograma.';
const OUTDATED = 'O plano mudou em outro lugar. Recarregue a página.';
const STEP_GONE = 'Uma das etapas não existe mais. Recarregue a página.';
const INVALID_STATUS = 'Status inválido.';
const SAVE_ERROR = 'Não foi possível salvar agora. Tente de novo.';

let testDb: TestDb;
let ownerId: string;
let otherUserId: string;

/** Uma proposta como a do cadastro: nada aprovado e a segunda etapa sem estimativa. */
async function seedProposal() {
  const activityId = await seedActivity(testDb.db, ownerId, { aiJustification: 'Leitura antes da prática.' });
  const first = await seedStep(testDb.db, ownerId, activityId, { title: 'Ler', approvedAt: null });
  const second = await seedStep(testDb.db, ownerId, activityId, {
    title: 'Praticar',
    orderIndex: 1,
    estimatedMinutes: null,
    needsClarification: true,
    approvedAt: null,
  });
  return { activityId, first, second };
}

function planStep(id: string | null, title = 'Etapa', estimatedMinutes: number | null = 60, approved = true) {
  return { id, title, estimatedMinutes, approved };
}

/**
 * Um plano que muda prioridade e prazo, para qualquer gravação indevida aparecer. Sem `loadedStepIds`, o formulário
 * abriu só com as etapas que está mandando.
 */
function plan(
  steps: ReturnType<typeof planStep>[],
  loadedStepIds: string[] = steps.flatMap((step) => (step.id === null ? [] : [step.id])),
) {
  return { priority: 'alta', deadline: '2027-01-15', loadedStepIds, steps };
}

async function read(activityId: string): Promise<ActivityWithSteps> {
  const activity = await getActivityWithSteps(testDb.db, ownerId, activityId);
  if (activity === null) throw new Error('atividade não encontrada');
  return activity;
}

/** Todas as linhas de atividades e etapas: prova que uma recusa não gravou nada. */
async function snapshot() {
  return {
    activities: await testDb.db.select().from(schema.activities).orderBy(asc(schema.activities.id)),
    steps: await testDb.db.select().from(schema.activitySteps).orderBy(asc(schema.activitySteps.id)),
  };
}

function revalidated(activityId: string): string[][] {
  return [[`/atividades/${activityId}`], ['/atividades'], ['/hoje']];
}

beforeAll(async () => {
  testDb = await createTestDb();
  ownerId = await seedUser(testDb.db, 'dono@exemplo.com');
  otherUserId = await seedUser(testDb.db, 'outro@exemplo.com');
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  wiring.db = testDb.db;
  wiring.requireUser.mockReset().mockResolvedValue({ userId: ownerId });
  wiring.revalidatePath.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await testDb.db.delete(schema.activities); // as etapas vão junto (cascata)
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('savePlan e changeActivityStatus (Server Actions da revisão)', () => {
  // Os casos com lixo fixam a ordem: `requireUser` vem antes até da validação.
  it.each([
    ['savePlan', (id: string, step: string) => savePlan(id, plan([planStep(step)]))],
    ['savePlan com lixo', () => savePlan('x', {})],
    ['changeActivityStatus', (id: string) => changeActivityStatus(id, 'pausado')],
    ['changeActivityStatus com lixo', () => changeActivityStatus('x', 'y')],
  ])('sem sessão (%s): o redirect de requireUser propaga e nada é gravado', async (_case, call) => {
    const { activityId, first } = await seedProposal();
    const before = await snapshot();
    wiring.requireUser.mockImplementation(async () => redirect('/login'));

    await expect(call(activityId, first)).rejects.toMatchObject({ digest: expect.stringContaining(';/login;') });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['texto que não é uuid', 'abc'],
    ['ausente', undefined],
    ['número', 42],
  ])('id de atividade inválido (%s): recusado antes do banco', async (_case, activityId) => {
    expect(await savePlan(activityId, plan([planStep(null)]))).toEqual({ ok: false, message: NOT_FOUND });
    expect(await changeActivityStatus(activityId, 'pausado')).toEqual({ ok: false, message: NOT_FOUND });

    // Chegando ao banco, um id malformado viraria erro (e log).
    expect(console.error).not.toHaveBeenCalled();
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['não é um objeto', 'aprovar', 'Plano inválido.'],
    ['sem loadedStepIds', { priority: 'alta', deadline: null, steps: [planStep(null)] }, 'Plano inválido.'],
    ['sem etapas', plan([]), 'O plano precisa de pelo menos uma etapa.'],
    ['etapa sem título', plan([planStep(null, '  ')]), 'Dê um título a cada etapa.'],
    ['etapa aprovada sem estimativa', plan([planStep(null, 'Nova', null)]), MISSING_ESTIMATE],
  ])('plano inválido (%s): devolve a mensagem do schema e não grava', async (_case, payload, message) => {
    const { activityId } = await seedProposal();
    const before = await snapshot();

    expect(await savePlan(activityId, payload)).toEqual({ ok: false, message });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('aprovar o plano grava as etapas, limpa a sinalização e redesenha a revisão, a lista e o Hoje', async () => {
    const { activityId, first, second } = await seedProposal();

    const result = await savePlan(activityId, plan([planStep(first, 'Ler', 90), planStep(second, 'Praticar', 45)]));

    expect(result).toEqual({ ok: true });
    const saved = await read(activityId);
    expect(saved).toMatchObject({ priority: 'alta', deadline: '2027-01-15' });
    expect(saved.steps).toMatchObject([
      { id: first, estimatedMinutes: 90, needsClarification: false, approvedAt: expect.any(Date) },
      { id: second, estimatedMinutes: 45, needsClarification: false, approvedAt: expect.any(Date) },
    ]);
    expect(wiring.revalidatePath.mock.calls).toEqual(revalidated(activityId));
  });

  it('B não salva o plano nem muda o status da atividade de A', async () => {
    const { activityId, first, second } = await seedProposal();
    const before = await snapshot();
    wiring.requireUser.mockResolvedValue({ userId: otherUserId });

    const saved = await savePlan(activityId, plan([planStep(first), planStep(second)]));
    const changed = await changeActivityStatus(activityId, 'concluido');

    expect(saved).toEqual({ ok: false, message: NOT_FOUND });
    expect(changed).toEqual({ ok: false, message: NOT_FOUND });
    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('remover etapa com tempo registrado é recusado e nada é gravado', async () => {
    const activityId = await seedActivity(testDb.db, ownerId);
    const kept = await seedStep(testDb.db, ownerId, activityId);
    const worked = await seedStep(testDb.db, ownerId, activityId, { orderIndex: 1, actualMinutes: 30 });
    const before = await snapshot();

    const result = await savePlan(activityId, plan([planStep(kept)], [kept, worked]));

    expect(result).toEqual({ ok: false, message: HAS_EXECUTION });
    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('etapa criada depois que o formulário abriu: avisa que o plano mudou e não a apaga', async () => {
    const { activityId, first } = await seedProposal(); // a segunda etapa não está no formulário
    const before = await snapshot();

    expect(await savePlan(activityId, plan([planStep(first)]))).toEqual({ ok: false, message: OUTDATED });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('etapa que já foi apagada em outro lugar: avisa para recarregar e não grava', async () => {
    const activityId = await seedActivity(testDb.db, ownerId);
    const kept = await seedStep(testDb.db, ownerId, activityId);
    const gone = crypto.randomUUID();
    const before = await snapshot();

    const result = await savePlan(activityId, plan([planStep(kept), planStep(gone)]));

    expect(result).toEqual({ ok: false, message: STEP_GONE });
    expect(await snapshot()).toEqual(before);
  });

  it('pausa, retoma e conclui, redesenhando a revisão, a lista e o Hoje', async () => {
    const { activityId } = await seedProposal();

    for (const status of ['pausado', 'ativo', 'concluido'] as const) {
      wiring.revalidatePath.mockReset();

      expect(await changeActivityStatus(activityId, status)).toEqual({ ok: true });

      expect((await read(activityId)).status).toBe(status);
      expect(wiring.revalidatePath.mock.calls).toEqual(revalidated(activityId));
    }
  });

  it.each(['arquivado', '', null, undefined])('status fora da lista (%s): recusado sem gravar', async (status) => {
    const { activityId } = await seedProposal();
    const before = await snapshot();

    expect(await changeActivityStatus(activityId, status)).toEqual({ ok: false, message: INVALID_STATUS });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('plano recusado pelo banco: nada fica pela metade e o log não leva o texto das etapas', async () => {
    const { activityId, first, second } = await seedProposal();
    const before = await snapshot();
    // U+0000 o Postgres recusa (22021) na segunda etapa, depois de a prioridade e a primeira já terem sido gravadas.
    const payload = plan([planStep(first), planStep(second, 'segredo\u0000')]);

    expect(await savePlan(activityId, payload)).toEqual({ ok: false, message: SAVE_ERROR });

    // A saída inteira é fixada: a mensagem do Drizzle traria o SQL e os parâmetros.
    expect(vi.mocked(console.error).mock.calls).toEqual([['[atividades] falha ao gravar o plano:', 'Error (22021)']]);
    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('banco fora do ar ao mudar o status: devolve a frase sem lançar e registra só o nome do erro', async () => {
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    const result = await changeActivityStatus(crypto.randomUUID(), 'pausado');

    expect(result).toEqual({ ok: false, message: SAVE_ERROR });
    expect(vi.mocked(console.error).mock.calls).toEqual([['[atividades] falha ao mudar o status:', 'Error']]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });
});

describe('rascunho da revisão (o que a tela manda)', () => {
  const proposed = { approvedAt: null };

  it('proposta nova: só as etapas com estimativa já vêm marcadas para aprovar (A14)', () => {
    const activity = activityWithSteps({
      steps: [
        stepRecord({ ...proposed, id: 'a' }),
        stepRecord({ ...proposed, id: 'b', estimatedMinutes: null }),
      ],
    });

    expect(toDraft(activity).steps).toMatchObject([
      { id: 'a', minutes: '60', approved: true },
      { id: 'b', minutes: '', approved: false },
    ]);
  });

  it.each([
    ['outra etapa já aprovada', {}],
    ['outra etapa com tempo registrado', { ...proposed, actualMinutes: 15 }],
  ])('plano já mexido (%s): etapa desmarcada continua desmarcada', (_case, other) => {
    const activity = activityWithSteps({
      steps: [stepRecord({ id: 'a', ...other }), stepRecord({ ...proposed, id: 'b' })],
    });

    expect(toDraft(activity).steps[1].approved).toBe(false);
  });

  it('minutos em texto viram inteiro, ou nulo quando o campo está vazio', () => {
    const draft = toDraft(activityWithSteps({ steps: [stepRecord({ id: 'a' }), stepRecord({ id: 'b' })] }));
    const typed = { ...draft, steps: [{ ...draft.steps[0], minutes: ' 45 ' }, { ...draft.steps[1], minutes: ' ' }] };

    expect(toPlanPayload(typed).steps.map((step) => step.estimatedMinutes)).toEqual([45, null]);
  });

  it('remover e adicionar no rascunho salva, e o rascunho recarregado salva de novo sem duplicar', async () => {
    const { activityId, first, second } = await seedProposal();
    const draft = toDraft(await read(activityId));
    const added = { key: 'new-1', id: null, title: 'Revisar', minutes: '30', approved: true };

    // A segunda sai do rascunho, mas continua em `loadedStepIds`: sem isso o plano seria recusado como desatualizado.
    const payload = toPlanPayload({ ...draft, steps: [draft.steps[0], added] });
    expect(payload.loadedStepIds).toEqual([first, second]);
    expect(await savePlan(activityId, payload)).toEqual({ ok: true });

    const reloaded = toDraft(await read(activityId));
    expect(reloaded.steps.map((step) => step.title)).toEqual(['Ler', 'Revisar']);
    expect(reloaded.steps.map((step) => step.id)).toEqual([first, expect.any(String)]);
    expect(await savePlan(activityId, toPlanPayload(reloaded))).toEqual({ ok: true });
    expect((await read(activityId)).steps.map((step) => step.id)).toEqual(reloaded.loadedStepIds);
  });

  const done = { status: 'concluida' as const };

  it.each([
    ['todas as aprovadas concluídas', { steps: [stepRecord(done), stepRecord(proposed)] }, true],
    ['uma aprovada pendente', { steps: [stepRecord(done), stepRecord()] }, false],
    ['nenhuma aprovada', { steps: [stepRecord(proposed)] }, false],
    ['atividade já concluída', { status: 'concluido' as const, steps: [stepRecord(done)] }, false],
  ])('sugestão de concluir a atividade (%s) (P5)', (_case, overrides, expected) => {
    expect(shouldSuggestConclusion(activityWithSteps(overrides))).toBe(expected);
  });
});
