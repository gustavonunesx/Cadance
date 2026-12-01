import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema';

/** O `db` do Drizzle, de qualquer driver Postgres (`pg` no app, PGlite nos testes). */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
