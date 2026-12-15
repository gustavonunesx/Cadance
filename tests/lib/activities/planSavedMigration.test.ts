import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { activities } from '@/lib/db/schema';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

let testDb: TestDb;

/** Roda a 0003 outra vez sobre o banco já migrado, como num banco que tinha linhas antes dela. */
async function runMigration(): Promise<void> {
  const file = await readFile('drizzle/0003_plano-salvo.sql', 'utf8');
  for (const statement of file.split('--> statement-breakpoint')) await testDb.db.execute(sql.raw(statement));
}

async function savedAtById(): Promise<Map<string, Date | null>> {
  const rows = await testDb.db.select({ id: activities.id, savedAt: activities.planSavedAt }).from(activities);
  return new Map(rows.map((row) => [row.id, row.savedAt]));
}

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('migration 0003 (plan_saved_at)', () => {
  it('marca como salvo só o plano com etapa aprovada ou com tempo registrado; repetir não muda nada', async () => {
    const userId = await seedUser(testDb.db, 'migracao@teste.dev');
    const approved = await seedActivity(testDb.db, userId);
    await seedStep(testDb.db, userId, approved);
    const worked = await seedActivity(testDb.db, userId);
    await seedStep(testDb.db, userId, worked, { approvedAt: null, actualMinutes: 15 });
    const proposal = await seedActivity(testDb.db, userId);
    await seedStep(testDb.db, userId, proposal, { approvedAt: null });

    await runMigration();
    const first = await savedAtById();
    await runMigration();

    expect(first.get(approved)).toBeInstanceOf(Date);
    expect(first.get(worked)).toBeInstanceOf(Date);
    expect(first.get(proposal)).toBeNull();
    expect(await savedAtById()).toEqual(first);
  });
});
