import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { asc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { redirect } from 'next/navigation';
import { removeActivity } from '@/app/atividades/actions';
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
const DELETE_ERROR = 'Não foi possível excluir agora. Tente de novo.';
const DELETE_LOG_PREFIX = '[atividades] falha ao excluir a atividade:';

let testDb: TestDb;
let ownerId: string;
let otherUserId: string;

/** O sucesso da action é um redirect do Next, que chega como exceção com este `digest`. */
function redirectTo(path: string): { digest: string } {
  return { digest: expect.stringContaining(`;${path};`) };
}

/** Uma atividade com duas etapas, uma delas com tempo e com o registro da sessão. */
async function seedWorkedActivity(userId = ownerId) {
  const activityId = await seedActivity(testDb.db, userId);
  const stepId = await seedStep(testDb.db, userId, activityId, { actualMinutes: 30, status: 'em_andamento' });
  await seedStep(testDb.db, userId, activityId, { orderIndex: 1 });
  await testDb.db
    .insert(schema.executionLogs)
    .values({ stepId, userId, sessionKey: crypto.randomUUID(), plannedMinutes: 60, actualMinutes: 30 });
  return { activityId, stepId };
}

/** Todas as atividades, etapas e registros, de todos os usuários: prova o que uma exclusão levou e o que deixou. */
async function snapshot() {
  return {
    activities: await testDb.db.select().from(schema.activities).orderBy(asc(schema.activities.id)),
    steps: await testDb.db.select().from(schema.activitySteps).orderBy(asc(schema.activitySteps.id)),
    logs: await testDb.db.select().from(schema.executionLogs).orderBy(asc(schema.executionLogs.id)),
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
  await testDb.db.delete(schema.activities); // as etapas e os registros vão junto (cascata)
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('removeActivity ("Excluir atividade")', () => {
  // O caso com lixo fixa a ordem: `requireUser` vem antes até da validação (sem ele, a resposta seria uma recusa).
  it.each([
    ['id válido', (activityId: string) => removeActivity(activityId)],
    ['lixo', () => removeActivity('x')],
  ])('sem sessão (%s): o redirect de requireUser propaga e nada é apagado', async (_case, call) => {
    const { activityId } = await seedWorkedActivity();
    const before = await snapshot();
    wiring.requireUser.mockImplementation(async () => redirect('/login'));

    await expect(call(activityId)).rejects.toMatchObject(redirectTo('/login'));

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('apaga a atividade com as etapas e os registros, redesenha a lista e o Hoje e vai para a lista', async () => {
    const doomed = await seedWorkedActivity();
    await seedWorkedActivity(); // outra do dono
    await seedWorkedActivity(otherUserId); // de outro usuário
    const before = await snapshot();
    // Sem as etapas e os registros por baixo, a prova da cascata seria vazia.
    expect([before.activities.length, before.steps.length, before.logs.length]).toEqual([3, 6, 3]);

    await expect(removeActivity(doomed.activityId)).rejects.toMatchObject(redirectTo('/atividades'));

    // Só a atividade apagada sai, com o que é dela; as outras do dono e as de outro usuário ficam como estavam.
    expect(await snapshot()).toEqual({
      activities: before.activities.filter((activity) => activity.id !== doomed.activityId),
      steps: before.steps.filter((step) => step.activityId !== doomed.activityId),
      logs: before.logs.filter((log) => log.stepId !== doomed.stepId),
    });
    // A lista e o Hoje são redesenhados antes do redirect, que é uma exceção e encerra a função.
    expect(wiring.revalidatePath.mock.calls).toEqual([['/atividades'], ['/hoje']]);
    // O redirect fica fora do `try`: dentro dele viraria "erro ao excluir".
    expect(console.error).not.toHaveBeenCalled();
  });

  it('B não exclui a atividade de A', async () => {
    const { activityId } = await seedWorkedActivity();
    const before = await snapshot();
    wiring.requireUser.mockResolvedValue({ userId: otherUserId });

    expect(await removeActivity(activityId)).toEqual({ ok: false, message: NOT_FOUND });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('um id que não existe: recusa sem apagar nada nem redesenhar', async () => {
    await seedWorkedActivity();
    const before = await snapshot();

    expect(await removeActivity(crypto.randomUUID())).toEqual({ ok: false, message: NOT_FOUND });

    expect(await snapshot()).toEqual(before);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['texto que não é uuid', 'abc'],
    ['ausente', undefined],
    ['número', 42],
    ['nulo', null],
  ])('id inválido (%s): recusado antes do banco', async (_case, activityId) => {
    expect(await removeActivity(activityId)).toEqual({ ok: false, message: NOT_FOUND });

    // Chegando ao banco, um id malformado viraria erro (e log).
    expect(console.error).not.toHaveBeenCalled();
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('banco fora do ar: devolve a frase sem lançar e registra só o nome do erro', async () => {
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    const result = await removeActivity(crypto.randomUUID());

    expect(result).toEqual({ ok: false, message: DELETE_ERROR });
    // A saída inteira é fixada: a mensagem do erro (com o SQL e os parâmetros) não vai para o log.
    expect(vi.mocked(console.error).mock.calls).toEqual([[DELETE_LOG_PREFIX, 'Error']]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });
});
