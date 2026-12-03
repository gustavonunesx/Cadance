import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { redirect } from 'next/navigation';
import { saveRoutine } from '@/app/rotina/actions';
import { rowsToSlots } from '@/lib/availability/mapping';
import { getAvailability, saveAvailability } from '@/lib/availability/queries';
import * as schema from '@/lib/db/schema';
import type { AvailabilitySlot } from '@/lib/scheduler';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (sessão, cache do Next e conexão); o schema Zod, as consultas e o banco (PGlite) são os reais.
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

// Copy da maquete aprovada, repetida aqui de propósito: o teste fixa a frase que a pessoa lê.
const SAVE_ERROR =
  'Não foi possível salvar agora. Confira sua conexão e tente de novo. O que você ajustou continua na tela.';
const WRONG_LENGTH = 'A rotina precisa ter 21 períodos (7 dias × 3).';
const LOG_PREFIX = '[rotina] falha ao gravar a disponibilidade:';

/** Semana com `hours` em todos os períodos (válida até 8 h) e pico na segunda de manhã. */
function week(hours: number): AvailabilitySlot[] {
  return rowsToSlots([]).map((slot) => ({ ...slot, hours, isPeak: slot.weekday === 1 && slot.period === 'manha' }));
}

let testDb: TestDb;
let sessionUserId: string;
let otherUserId: string;

/** A tabela inteira, em ordem estável: mostra o que mudou (ou não) para qualquer usuário. */
function allRows() {
  const { userId, weekday, period } = schema.availability;
  return testDb.db.select().from(schema.availability).orderBy(userId, weekday, period);
}

beforeAll(async () => {
  testDb = await createTestDb();
  sessionUserId = await seedUser(testDb.db, 'dono@exemplo.com');
  otherUserId = await seedUser(testDb.db, 'outro@exemplo.com');
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  wiring.db = testDb.db;
  wiring.requireUser.mockReset().mockResolvedValue({ userId: sessionUserId });
  wiring.revalidatePath.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await testDb.db.delete(schema.availability);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('saveRoutine (Server Action da Rotina)', () => {
  // O payload inválido sem sessão fixa a ordem: `requireUser` vem antes até da validação.
  it.each([
    ['rotina válida', week(2)],
    ['payload inválido', []],
  ])('sem sessão (%s): o redirect de requireUser propaga e nada é gravado', async (_case, payload) => {
    wiring.requireUser.mockImplementation(async () => redirect('/login'));

    await expect(saveRoutine(payload)).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;\w+;\/login;/),
    });

    expect(await allRows()).toEqual([]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['lista vazia', [], WRONG_LENGTH],
    ['20 períodos', week(1).slice(1), WRONG_LENGTH],
    ['13 horas num período', [{ ...week(1)[0], hours: 13 }, ...week(1).slice(1)], 'Cada período aceita no máximo 12 horas.'],
    ['dia com 36 horas', week(12), 'Um dia não pode passar de 24 horas.'],
    ['objeto no lugar da lista', { slots: week(1) }, 'Rotina inválida.'],
  ])('payload inválido (%s): é recusado na validação, sem tocar no banco', async (_case, payload, message) => {
    await saveAvailability(testDb.db, sessionUserId, week(3));
    const before = await allRows();

    const result = await saveRoutine(payload);

    expect(result).toEqual({ ok: false, message });
    expect(await allRows()).toEqual(before);
    expect(console.error).not.toHaveBeenCalled(); // o log é o da falha de gravação: nem se tentou gravar
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('grava os 21 slots do usuário da sessão e revalida /rotina', async () => {
    const routine = week(1.5);

    const result = await saveRoutine(routine);

    expect(result).toEqual({ ok: true });
    expect(await getAvailability(testDb.db, sessionUserId)).toEqual(routine);
    expect(await allRows()).toHaveLength(21);
    expect(wiring.revalidatePath.mock.calls).toEqual([['/rotina']]);
  });

  it('o userId vem só da sessão: chaves extras apontando para outro usuário não alcançam as linhas dele', async () => {
    await saveAvailability(testDb.db, otherUserId, week(3));
    const forged = week(1).map((slot) => ({ ...slot, userId: otherUserId, user_id: otherUserId }));

    const result = await saveRoutine(forged);

    expect(result).toEqual({ ok: true });
    expect(await getAvailability(testDb.db, sessionUserId)).toEqual(week(1));
    expect(await getAvailability(testDb.db, otherUserId)).toEqual(week(3));
  });

  it('banco fora do ar: devolve a frase da maquete sem lançar, registra só o nome do erro e não revalida', async () => {
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    const result = await saveRoutine(week(1));

    expect(result).toEqual({ ok: false, message: SAVE_ERROR });
    expect(vi.mocked(console.error).mock.calls).toEqual([[LOG_PREFIX, 'Error']]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('gravação recusada pelo banco: o log traz o nome e o código, nunca a mensagem com a consulta e `params:`', async () => {
    // Um id de sessão sem usuário viola a chave estrangeira no banco de verdade (o erro embute SQL e parâmetros).
    wiring.requireUser.mockResolvedValue({ userId: '00000000-0000-4000-8000-000000000000' });

    const result = await saveRoutine(week(1));

    expect(result).toEqual({ ok: false, message: SAVE_ERROR });
    // A saída inteira é fixada: nada além do prefixo, do nome e do código.
    expect(vi.mocked(console.error).mock.calls).toEqual([[LOG_PREFIX, 'Error (23503)']]);
  });
});
