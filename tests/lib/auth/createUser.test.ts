import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createUser } from '@/lib/auth/createUser';
import { user } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb();
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('createUser', () => {
  it('grava o e-mail normalizado, verificado e com id uuid', async () => {
    const created = await createUser(testDb.db, { email: '  Dono@Exemplo.COM ', name: 'Dono' });

    const [row] = await testDb.db.select().from(user).where(eq(user.id, created.id));
    expect(created.id).toMatch(UUID);
    expect(row.email).toBe('dono@exemplo.com');
    expect(row.name).toBe('Dono');
    expect(row.emailVerified).toBe(true);
  });

  it('sem nome, usa a parte do e-mail antes do @', async () => {
    const created = await createUser(testDb.db, { email: 'maria@exemplo.com' });

    const [row] = await testDb.db.select().from(user).where(eq(user.id, created.id));
    expect(row.name).toBe('maria');
  });

  it('recusa e-mail inválido', async () => {
    await expect(createUser(testDb.db, { email: 'sem-arroba' })).rejects.toThrow('Informe um e-mail válido.');
  });

  it('recusa e-mail repetido, mesmo com caixa diferente', async () => {
    await createUser(testDb.db, { email: 'repetido@exemplo.com' });

    await expect(createUser(testDb.db, { email: 'REPETIDO@exemplo.com' })).rejects.toThrow();
  });
});
