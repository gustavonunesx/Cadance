import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { activities, activitySteps, executionLogs, user } from '@/lib/db/schema';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

let testDb: TestDb;
let userCounter = 0;

interface SeededLog {
  userId: string;
  activityId: string;
  stepId: string;
  logId: string;
}

/** Um usuário novo com uma atividade, uma etapa e um registro inserido direto na tabela. */
async function seedLog(): Promise<SeededLog> {
  userCounter += 1;
  const userId = await seedUser(testDb.db, `registro${userCounter}@teste.dev`);
  const activityId = await seedActivity(testDb.db, userId);
  const stepId = await seedStep(testDb.db, userId, activityId);
  const [log] = await testDb.db
    .insert(executionLogs)
    .values({ stepId, userId, sessionKey: crypto.randomUUID(), plannedMinutes: 60, actualMinutes: 30 })
    .returning({ id: executionLogs.id });
  return { userId, activityId, stepId, logId: log.id };
}

/** Quantas linhas da atividade, da etapa e do registro ainda existem. */
async function remaining({ activityId, stepId, logId }: SeededLog): Promise<[number, number, number]> {
  const activityRows = await testDb.db.select().from(activities).where(eq(activities.id, activityId));
  const stepRows = await testDb.db.select().from(activitySteps).where(eq(activitySteps.id, stepId));
  const logRows = await testDb.db.select().from(executionLogs).where(eq(executionLogs.id, logId));
  return [activityRows.length, stepRows.length, logRows.length];
}

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('execution_logs é append-only (gatilho da migration, Postgres em memória)', () => {
  it('aceita o INSERT', async () => {
    const seeded = await seedLog();

    expect(await remaining(seeded)).toEqual([1, 1, 1]);
  });

  it('recusa o UPDATE e o registro continua como estava', async () => {
    const { logId } = await seedLog();

    await expect(
      testDb.db.update(executionLogs).set({ actualMinutes: 90 }).where(eq(executionLogs.id, logId)),
    ).rejects.toMatchObject({ cause: { code: 'P0001' } });
    const [log] = await testDb.db.select().from(executionLogs).where(eq(executionLogs.id, logId));
    expect(log.actualMinutes).toBe(30);
  });

  it('recusa o DELETE direto', async () => {
    const seeded = await seedLog();

    await expect(
      testDb.db.delete(executionLogs).where(eq(executionLogs.id, seeded.logId)),
    ).rejects.toMatchObject({ cause: { code: 'P0001' } });
    expect(await remaining(seeded)).toEqual([1, 1, 1]);
  });

  it('recusa registro de B apontando para a etapa de A (P6)', async () => {
    const { stepId } = await seedLog();
    const { userId: userB } = await seedLog();

    await expect(
      testDb.db
        .insert(executionLogs)
        .values({ stepId, userId: userB, sessionKey: crypto.randomUUID(), plannedMinutes: 60, actualMinutes: 30 }),
    ).rejects.toMatchObject({ cause: { code: '23503', constraint: 'execution_logs_step_fk' } });
  });

  it('apagar a atividade leva a etapa e o registro junto (cascata de 2 níveis)', async () => {
    const seeded = await seedLog();

    await testDb.db.delete(activities).where(eq(activities.id, seeded.activityId));

    expect(await remaining(seeded)).toEqual([0, 0, 0]);
  });

  it('apagar o usuário leva a atividade, a etapa e o registro junto', async () => {
    const seeded = await seedLog();

    await testDb.db.delete(user).where(eq(user.id, seeded.userId));

    expect(await remaining(seeded)).toEqual([0, 0, 0]);
  });
});
