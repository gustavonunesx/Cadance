import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { redirect } from 'next/navigation';
import { registerExecution } from '@/app/hoje/actions';
import { formatClock, toLogPayload, toSessionMinutes, UNANSWERED_MESSAGE } from '@/app/hoje/record-draft';
import * as schema from '@/lib/db/schema';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (sessão, cache do Next e conexão); o schema Zod, as consultas e o banco (PGlite) são os
// reais.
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

// Frases fixadas de propósito: o teste prende o que a pessoa lê.
const NOT_FOUND = 'Etapa não encontrada.';
const NOT_APPROVED = 'Esta etapa ainda não foi aprovada.';
const ALREADY_DONE = 'Esta etapa já foi concluída.';
const NOT_ACTIVE = 'Esta atividade não está ativa (pausada ou concluída). Retome-a para registrar tempo.';
const RETRY_HINT = 'Toque em Registrar de novo, sem fechar este formulário: reenviar não conta duas vezes.';
const SAVE_ERROR = `Não foi possível registrar agora. ${RETRY_HINT}`;
const ALREADY_RECORDED = 'Esta sessão já tinha sido registrada com 30 min. As alterações não foram salvas.';
const INVALID_MINUTES = 'Informe de 1 a 480 minutos.';
const LOG_PREFIX = '[hoje] falha ao registrar a execução:';
const REVALIDATED = [['/hoje'], ['/atividades']];
const UNTOUCHED = { actualMinutes: 0, status: 'pendente' };

let testDb: TestDb;
let ownerId: string;
let otherUserId: string;
/** Uma etapa aprovada de 120 min, de `ownerId`, refeita a cada teste. */
let stepId: string;

/** O que a tela manda: sessão parcial de 30 min, sem motivo nem nota. */
function payload(overrides: Record<string, unknown> = {}) {
  return {
    stepId,
    sessionKey: crypto.randomUUID(),
    sessionMinutes: 30,
    completed: false,
    reason: null,
    note: null,
    ...overrides,
  };
}

async function readStep() {
  const [step] = await testDb.db
    .select({ actualMinutes: schema.activitySteps.actualMinutes, status: schema.activitySteps.status })
    .from(schema.activitySteps)
    .where(eq(schema.activitySteps.id, stepId));
  return step;
}

async function readLogs() {
  return testDb.db.select().from(schema.executionLogs);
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
  await testDb.db.delete(schema.activities); // etapas e registros vão junto (cascata)
  const activityId = await seedActivity(testDb.db, ownerId);
  stepId = await seedStep(testDb.db, ownerId, activityId, { estimatedMinutes: 120 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('registerExecution (Server Action do Hoje)', () => {
  // O caso com lixo fixa a ordem: `requireUser` vem antes até da validação.
  it.each([
    ['registro válido', () => payload()],
    ['lixo', () => 'x'],
  ])('sem sessão (%s): o redirect de requireUser propaga e nada é gravado', async (_case, build) => {
    wiring.requireUser.mockImplementation(async () => redirect('/login'));

    await expect(registerExecution(build())).rejects.toMatchObject({ digest: expect.stringContaining(';/login;') });

    expect(await readLogs()).toEqual([]);
    expect(await readStep()).toEqual(UNTOUCHED);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['não é um objeto', () => 'concluí', 'Registro inválido.'],
    ['id de etapa que não é uuid', () => payload({ stepId: 'abc' }), 'Etapa inválida.'],
    ['sem sessionKey', () => payload({ sessionKey: undefined }), 'Registro inválido.'],
    ['zero minutos', () => payload({ sessionMinutes: 0 }), INVALID_MINUTES],
    ['mais de 480 minutos', () => payload({ sessionMinutes: 481 }), INVALID_MINUTES],
    ['minutos que não são número', () => payload({ sessionMinutes: Number.NaN }), INVALID_MINUTES],
    ['motivo fora da lista', () => payload({ reason: 'preguica' }), 'Motivo inválido.'],
    ['nota longa demais', () => payload({ note: 'a'.repeat(501) }), 'A nota aceita até 500 caracteres.'],
  ])('registro inválido (%s): devolve a mensagem do schema e não grava', async (_case, build, message) => {
    expect(await registerExecution(build())).toEqual({ ok: false, message });

    expect(await readLogs()).toEqual([]);
    expect(await readStep()).toEqual(UNTOUCHED);
    expect(console.error).not.toHaveBeenCalled(); // nem chegou ao banco
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('sessão parcial: soma o tempo, deixa a etapa em andamento e redesenha o Hoje e Atividades', async () => {
    const result = await registerExecution(payload({ reason: 'cansaco', note: '  parei na metade  ' }));

    expect(result).toEqual({ ok: true });
    expect(await readStep()).toEqual({ actualMinutes: 30, status: 'em_andamento' });
    expect(await readLogs()).toMatchObject([
      { stepId, userId: ownerId, reason: 'cansaco', note: 'parei na metade', plannedMinutes: 120, actualMinutes: 30 },
    ]);
    expect(wiring.revalidatePath.mock.calls).toEqual(REVALIDATED);
  });

  // Com `completed`, o reenvio chega numa etapa já concluída e mesmo assim é sucesso.
  it.each([false, true])('a mesma sessão enviada duas vezes (concluída: %s) soma uma vez só', async (completed) => {
    const session = payload({ completed });

    expect(await registerExecution(session)).toEqual({ ok: true });
    expect(await registerExecution(session)).toEqual({ ok: true });

    expect(await readLogs()).toHaveLength(1);
    expect(await readStep()).toMatchObject({ actualMinutes: 30 });
  });

  // A primeira resposta se perdeu; a pessoa mexe no formulário ainda aberto e reenvia com a mesma chave.
  it.each([
    ['trocando os minutos', false, { sessionMinutes: 45 }],
    ['marcando "Concluí"', false, { completed: true }],
    ['trocando os minutos de uma sessão que concluiu a etapa', true, { sessionMinutes: 45 }],
  ])('reenvio %s: avisa que valem os 30 min gravados e redesenha o Hoje', async (_case, completed, changes) => {
    const session = payload({ completed });
    await registerExecution(session);
    const stored = await readStep();
    wiring.revalidatePath.mockReset();

    const result = await registerExecution({ ...session, ...changes });

    expect(result).toEqual({ ok: false, message: ALREADY_RECORDED, alreadyRecorded: true });
    expect(await readLogs()).toMatchObject([{ actualMinutes: 30 }]);
    expect(await readStep()).toEqual(stored);
    expect(wiring.revalidatePath.mock.calls).toEqual(REVALIDATED);
  });

  // Cobre a IDEMPOTÊNCIA (`unique (user_id, session_key)`), não a concorrência: o PGlite tem uma conexão só, então as
  // duas chamadas entram em fila e a segunda já encontra a sessão gravada. A corrida de verdade (`for update` e
  // `unique` com duas conexões) só se confere num Postgres real.
  it('duas chamadas ao mesmo tempo com a mesma sessão (toque duplo): um registro só', async () => {
    const session = payload();

    const results = await Promise.all([registerExecution(session), registerExecution(session)]);

    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(await readLogs()).toHaveLength(1);
    expect(await readStep()).toMatchObject({ actualMinutes: 30 });
  });

  it('B não registra tempo na etapa de A, nem reenviando a sessionKey de A', async () => {
    const sessionOfA = payload();
    await registerExecution(sessionOfA);
    wiring.revalidatePath.mockReset();
    wiring.requireUser.mockResolvedValue({ userId: otherUserId });

    expect(await registerExecution(payload({ completed: true }))).toEqual({ ok: false, message: NOT_FOUND });
    expect(await registerExecution(sessionOfA)).toEqual({ ok: false, message: NOT_FOUND });

    expect(await readLogs()).toMatchObject([{ userId: ownerId }]);
    expect(await readStep()).toEqual({ actualMinutes: 30, status: 'em_andamento' });
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('concluí: a etapa fica concluída e uma nova sessão nela é recusada', async () => {
    expect(await registerExecution(payload({ completed: true }))).toEqual({ ok: true });
    expect(await readStep()).toEqual({ actualMinutes: 30, status: 'concluida' });
    wiring.revalidatePath.mockReset();

    expect(await registerExecution(payload())).toEqual({ ok: false, message: ALREADY_DONE });

    expect(await readLogs()).toHaveLength(1);
    expect(await readStep()).toEqual({ actualMinutes: 30, status: 'concluida' });
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('etapa que não está aprovada não recebe tempo', async () => {
    await testDb.db.update(schema.activitySteps).set({ approvedAt: null }).where(eq(schema.activitySteps.id, stepId));

    expect(await registerExecution(payload())).toEqual({ ok: false, message: NOT_APPROVED });

    expect(await readLogs()).toEqual([]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  // O Hoje aberto em outro aparelho ainda mostra o bloco de uma atividade que já foi pausada ou concluída.
  it.each([
    ['pausada', 'pausado'],
    ['concluída', 'concluido'],
  ] as const)('atividade %s não recebe tempo: devolve a frase e nada é gravado', async (_case, status) => {
    await testDb.db.update(schema.activities).set({ status }).where(eq(schema.activities.userId, ownerId));

    expect(await registerExecution(payload({ completed: true }))).toEqual({ ok: false, message: NOT_ACTIVE });

    expect(await readLogs()).toEqual([]);
    expect(await readStep()).toEqual(UNTOUCHED);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('banco fora do ar: devolve a frase sem lançar e registra só o nome do erro', async () => {
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    expect(await registerExecution(payload())).toEqual({ ok: false, message: SAVE_ERROR });

    expect(vi.mocked(console.error).mock.calls).toEqual([[LOG_PREFIX, 'Error']]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('gravação recusada pelo banco: nada fica pela metade e o log não leva a nota', async () => {
    // U+0000 o Postgres recusa (22021).
    expect(await registerExecution(payload({ note: 'segredo\u0000' }))).toEqual({ ok: false, message: SAVE_ERROR });

    // A saída inteira é fixada: a mensagem do Drizzle traria o SQL e os parâmetros.
    expect(vi.mocked(console.error).mock.calls).toEqual([[LOG_PREFIX, 'Error (22021)']]);
    expect(await readLogs()).toEqual([]);
    expect(await readStep()).toEqual(UNTOUCHED);
  });
});

describe('cronômetro e registro (o que a tela manda)', () => {
  it.each([
    [0, '00:00'],
    [999, '00:00'],
    [65_000, '01:05'],
    [75 * 60_000 + 3_000, '75:03'],
  ])('relógio com %i ms mostra %s', (elapsedMs, clock) => {
    expect(formatClock(elapsedMs)).toBe(clock);
  });

  it.each([
    [0, 1],
    [20_000, 1],
    [90_000, 2],
    [149_000, 2],
    [600 * 60_000, 600], // esquecido ligado: não é cortado em silêncio; o schema pede para corrigir
  ])('%i ms de cronômetro sugerem %i min', (elapsedMs, minutes) => {
    expect(toSessionMinutes(elapsedMs)).toBe(minutes);
  });

  it('sem resposta do servidor, a mensagem manda reenviar sem fechar o formulário', () => {
    expect(UNANSWERED_MESSAGE).toBe(`Não veio a confirmação do registro. Confira sua conexão. ${RETRY_HINT}`);
  });

  it('sem motivo e com a nota em branco vão os dois nulos, e os minutos como número', () => {
    const draft = { minutes: ' 45 ', completed: true, reason: null, note: '   ' };

    expect(toLogPayload('etapa', 'chave', draft)).toEqual({
      stepId: 'etapa',
      sessionKey: 'chave',
      sessionMinutes: 45,
      completed: true,
      reason: null,
      note: null,
    });
  });

  it('o que o formulário monta é aceito pela action; com os minutos em branco, é recusado', async () => {
    const draft = { minutes: '25', completed: false, reason: 'faltou_tempo' as const, note: 'reunião' };

    const blank = toLogPayload(stepId, crypto.randomUUID(), { ...draft, minutes: '' });
    expect(await registerExecution(blank)).toEqual({ ok: false, message: INVALID_MINUTES });
    expect(await registerExecution(toLogPayload(stepId, crypto.randomUUID(), draft))).toEqual({ ok: true });

    expect(await readLogs()).toMatchObject([{ actualMinutes: 25, reason: 'faltou_tempo', note: 'reunião' }]);
  });
});
