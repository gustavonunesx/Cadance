import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';

export interface TestDb {
  db: Database;
  close: () => Promise<void>;
}

/** PGlite com as migrations de `drizzle/` aplicadas. Cada arquivo de teste cria o seu. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: 'drizzle' });
  return { db, close: () => client.close() };
}

/** Cria um usuário mínimo (e-mail já verificado) e devolve o id. */
export async function seedUser(db: Database, email: string): Promise<string> {
  const [created] = await db
    .insert(schema.user)
    .values({ name: email, email, emailVerified: true })
    .returning({ id: schema.user.id });
  return created.id;
}
