import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { PERIODS } from '@/lib/availability/constants';
import { rowsToSlots } from '@/lib/availability/mapping';
import { getAvailability, saveAvailability } from '@/lib/availability/queries';
import { availability } from '@/lib/db/schema';
import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

/** Slot de pico: [dia da semana (0 = domingo), período]. */
type PeakSlot = readonly [weekday: number, period: Period];

/**
 * Semana de exemplo com horas diferentes em cada um dos 21 slots (0,5 h a 10,5 h, na grade de 30 min, no
 * máximo 22,5 h por dia): trocar dia ou período na gravação muda o resultado. `shift` (0 ou 1) soma
 * `shift / 2` h a todos os slots, para uma segunda semana toda diferente; `peaks` marca os slots de pico.
 */
function sampleWeek(shift: number, peaks: readonly PeakSlot[]): AvailabilitySlot[] {
  return rowsToSlots([]).map((slot) => ({
    ...slot,
    hours: (PERIODS.indexOf(slot.period) * 7 + slot.weekday + 1 + shift) / 2,
    isPeak: peaks.some(([weekday, period]) => weekday === slot.weekday && period === slot.period),
  }));
}

let testDb: TestDb;
let userCounter = 0;

async function newUser(): Promise<string> {
  userCounter += 1;
  return seedUser(testDb.db, `usuario${userCounter}@teste.dev`);
}

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('getAvailability e saveAvailability (Postgres em memória, migration real)', () => {
  it('usuário sem linhas recebe os 21 slots zerados', async () => {
    const userId = await newUser();

    expect(await getAvailability(testDb.db, userId)).toEqual(rowsToSlots([]));
  });

  it('grava as 21 linhas e devolve os mesmos slots, com as horas como número', async () => {
    const userId = await newUser();
    const week = sampleWeek(0, [
      [1, 'noite'],
      [3, 'tarde'],
    ]);

    await saveAvailability(testDb.db, userId, week);
    const slots = await getAvailability(testDb.db, userId);
    const rows = await testDb.db.select().from(availability).where(eq(availability.userId, userId));

    expect(slots).toEqual(week);
    expect(typeof slots[0].hours).toBe('number');
    expect(rows).toHaveLength(21);
  });

  it('regravar atualiza horas e picos (um sai, um fica, um entra) sem duplicar linhas', async () => {
    const userId = await newUser();
    const first = sampleWeek(0, [
      [1, 'noite'],
      [4, 'tarde'],
    ]);
    const second = sampleWeek(1, [
      [4, 'tarde'],
      [5, 'manha'],
    ]);

    await saveAvailability(testDb.db, userId, first);
    expect(await getAvailability(testDb.db, userId)).toEqual(first);
    await saveAvailability(testDb.db, userId, second);
    const rows = await testDb.db.select().from(availability).where(eq(availability.userId, userId));

    expect(await getAvailability(testDb.db, userId)).toEqual(second);
    expect(rows).toHaveLength(21);
  });

  it('isolamento na leitura: o usuário B não vê a rotina do usuário A', async () => {
    const userA = await newUser();
    const userB = await newUser();
    await saveAvailability(testDb.db, userA, sampleWeek(0, [[1, 'noite']]));

    expect(await getAvailability(testDb.db, userB)).toEqual(rowsToSlots([]));
  });

  it('isolamento na gravação: gravar como B não altera as linhas de A', async () => {
    const userA = await newUser();
    const userB = await newUser();
    const weekA = sampleWeek(0, [[1, 'noite']]);
    const weekB = sampleWeek(1, [[5, 'manha']]);
    await saveAvailability(testDb.db, userA, weekA);

    await saveAvailability(testDb.db, userB, weekB);

    expect(await getAvailability(testDb.db, userA)).toEqual(weekA);
    expect(await getAvailability(testDb.db, userB)).toEqual(weekB);
    const rowsA = await testDb.db.select().from(availability).where(eq(availability.userId, userA));
    expect(rowsA).toHaveLength(21);
  });

  it('o banco recusa horas acima de 12 mesmo sem a validação do app (defesa em profundidade)', async () => {
    const userId = await newUser();

    // O Drizzle embrulha o erro do driver; a violação (23514 = check_violation) e a restrição ficam em `cause`.
    await expect(
      testDb.db.insert(availability).values({ userId, weekday: 0, period: 'manha', hours: 13, isPeak: false }),
    ).rejects.toMatchObject({ cause: { code: '23514', constraint: 'availability_hours_range' } });
  });
});
