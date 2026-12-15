import { sql } from 'drizzle-orm';
import { boolean, check, integer, numeric, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth-schema';

// Tabelas do login (user, session, account, verification): geradas pelo CLI do Better Auth. Não editar à mão.
export * from './auth-schema';

/**
 * Horas livres por dia da semana e período (SPEC-ROT §6). Sem RLS: a posse é checada pelo app
 * (`queries.ts` sempre filtra por `userId`). O passo de 30 min e o limite de 24 h por dia ficam na
 * validação do app, porque o banco não vê as 3 linhas do dia juntas.
 */
export const availability = pgTable(
  'availability',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** 0 = domingo ... 6 = sábado (contrato do scheduler). */
    weekday: integer('weekday').notNull(),
    period: text('period', { enum: ['manha', 'tarde', 'noite'] }).notNull(),
    /** `numeric` em modo número: o `pg` entrega texto e o Drizzle converte com `Number()` (V2). */
    hours: numeric('hours', { mode: 'number' }).notNull().default(0),
    isPeak: boolean('is_peak').notNull().default(false),
  },
  (table) => [
    unique('availability_user_weekday_period_key').on(table.userId, table.weekday, table.period),
    check('availability_weekday_range', sql`${table.weekday} between 0 and 6`),
    check('availability_period_values', sql`${table.period} in ('manha', 'tarde', 'noite')`),
    check('availability_hours_range', sql`${table.hours} >= 0 and ${table.hours} <= 12`),
  ],
);
