import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { redirect } from 'next/navigation';
import { concludeStep } from '@/app/atividades/actions';
import * as schema from '@/lib/db/schema';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (sessão, cache do Next, conexão e a IA); as consultas e o banco (PGlite) são os reais.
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
vi.mock('@/lib/ai/client', () => ({ getProposalRequester: () => null }));

// Frases fixadas de propósito: o teste prende o que a pessoa lê.
const NOT_FOUND = 'Atividade não encontrada.';
const NOT_CONCLUDABLE = 'Não foi possível concluir esta etapa. Recarregue a página.';
const SAVE_ERROR = 'Não foi possível salvar agora. Tente de novo.';

let testDb: TestDb;
let ownerId: string;
let otherUserId: string;

/** Etapa aprovada cujo tempo registrado já chegou à estimativa: sai do Hoje sem estar concluída. */
async function seedWorkedStep() {
  const activityId = await seedActivity(testDb.db, ownerId);
  const stepId = await seedStep(testDb.db, ownerId, activityId, { actualMinutes: 60, status: 'em_andamento' });
  return { activityId, stepId };
}

async function snapshot() {
  return {
    steps: await testDb.db.select().from(schema.activitySteps).orderBy(asc(schema.activitySteps.id)),
    logs: await testDb.db.select().from(schema.executionLogs),
  };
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

describe('concludeStep ("Concluir etapa" na revisão)', () => {
  it.each([
    ['ids válidos', (activityId: string, stepId: string) => concludeStep(activityId, stepId)],
    ['lixo', () => concludeStep('x', 'y')],
  ])('sem sessão (%s): o redirect de requireUser propaga e nada é gravado', async (_case, call) => {
    const { activityId, stepId } = await seedWorkedStep();
    const before = await snapshot();
    wiring.requireUser.mockImplementation(async () => redirect('/login'));

    await expect(call(activityId, stepId)).rejects.toMatchObject({ digest: expect.stringContaining(';/login;') });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['em andamento, com o tempo já batido', { actualMinutes: 60, status: 'em_andamento' as const }],
    ['pendente, sem tempo', {}],
  ])('conclui a etapa aprovada (%s) sem registrar minutos', async (_case, values) => {
    const activityId = await seedActivity(testDb.db, ownerId);
    const stepId = await seedStep(testDb.db, ownerId, activityId, values);
    await seedStep(testDb.db, ownerId, activityId, { orderIndex: 1 });
    const before = await snapshot();

    expect(await concludeStep(activityId, stepId)).toEqual({ ok: true });

    expect(await snapshot()).toEqual({
      steps: before.steps.map((step) => (step.id === stepId ? { ...step, status: 'concluida' } : step)),
      logs: [],
    });
    expect(wiring.revalidatePath.mock.calls).toEqual([[`/atividades/${activityId}`], ['/atividades'], ['/hoje']]);
  });

  it('repetir (outro aparelho, tela antiga) não é erro', async () => {
    const { activityId, stepId } = await seedWorkedStep();
    await concludeStep(activityId, stepId);

    expect(await concludeStep(activityId, stepId)).toEqual({ ok: true });
  });

  it('B não conclui a etapa de A', async () => {
    const { activityId, stepId } = await seedWorkedStep();
    const before = await snapshot();
    wiring.requireUser.mockResolvedValue({ userId: otherUserId });

    expect(await concludeStep(activityId, stepId)).toEqual({ ok: false, message: NOT_CONCLUDABLE });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('recusa a etapa não aprovada, a de outra atividade e a que não existe', async () => {
    const { activityId, stepId } = await seedWorkedStep();
    const proposed = await seedStep(testDb.db, ownerId, activityId, { orderIndex: 1, approvedAt: null });
    const otherActivity = await seedActivity(testDb.db, ownerId);
    const before = await snapshot();
    const refused = { ok: false, message: NOT_CONCLUDABLE };

    expect(await concludeStep(activityId, proposed)).toEqual(refused);
    expect(await concludeStep(otherActivity, stepId)).toEqual(refused);
    expect(await concludeStep(activityId, crypto.randomUUID())).toEqual(refused);

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['atividade', 'abc', crypto.randomUUID(), NOT_FOUND],
    ['etapa', crypto.randomUUID(), 42, NOT_CONCLUDABLE],
  ])('id de %s inválido: recusado antes do banco', async (_case, activityId, stepId, message) => {
    expect(await concludeStep(activityId, stepId)).toEqual({ ok: false, message });

    // Chegando ao banco, um id malformado viraria erro (e log).
    expect(console.error).not.toHaveBeenCalled();
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('banco fora do ar: devolve a frase sem lançar e registra só o nome do erro', async () => {
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    const result = await concludeStep(crypto.randomUUID(), crypto.randomUUID());

    expect(result).toEqual({ ok: false, message: SAVE_ERROR });
    expect(vi.mocked(console.error).mock.calls).toEqual([['[atividades] falha ao concluir a etapa:', 'Error']]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });
});
