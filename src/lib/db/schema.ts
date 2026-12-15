import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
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

/** SPEC-ATV §6 + P6 (user_id nas filhas), P7 (session_key), P9 (ai_justification). Enums iguais a `activities/constants.ts`. */
export const activities = pgTable(
  'activities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    category: text('category', { enum: ['estudo', 'academico', 'cliente', 'pessoal'] }).notNull(),
    clientLabel: text('client_label'), // só com categoria 'cliente'; nunca vai para a IA
    deadline: date('deadline', { mode: 'string' }), // 'YYYY-MM-DD' (V6)
    priority: text('priority', { enum: ['alta', 'media', 'baixa'] }).notNull().default('media'),
    status: text('status', { enum: ['ativo', 'pausado', 'concluido'] }).notNull().default('ativo'),
    aiJustification: text('ai_justification'), // nula quando a IA falhou (P9)
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    planSavedAt: timestamp('plan_saved_at', { withTimezone: true }), // nulo = proposta nunca salva: a revisão a pré-marca
  },
  (table) => [
    // Alvo das FKs compostas das tabelas filhas (P6).
    unique('activities_id_user_key').on(table.id, table.userId),
    index('activities_user_id_idx').on(table.userId),
    check('activities_category_values', sql`${table.category} in ('estudo', 'academico', 'cliente', 'pessoal')`),
    check('activities_priority_values', sql`${table.priority} in ('alta', 'media', 'baixa')`),
    check('activities_status_values', sql`${table.status} in ('ativo', 'pausado', 'concluido')`),
  ],
);

export const activitySteps = pgTable(
  'activity_steps',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    activityId: uuid('activity_id').notNull(),
    userId: uuid('user_id').notNull(), // redundante de propósito (P6): a FK composta garante que é o dono da atividade
    orderIndex: integer('order_index').notNull(),
    title: text('title').notNull(),
    estimatedMinutes: integer('estimated_minutes'), // nulo = sem estimativa válida ainda
    actualMinutes: integer('actual_minutes').notNull().default(0),
    difficulty: text('difficulty', { enum: ['leve', 'media', 'pesada'] }).notNull().default('media'),
    status: text('status', { enum: ['pendente', 'em_andamento', 'concluida'] }).notNull().default('pendente'),
    needsClarification: boolean('needs_clarification').notNull().default(false),
    confidence: text('confidence', { enum: ['alta', 'media', 'baixa'] }),
    approvedAt: timestamp('approved_at', { withTimezone: true }), // nulo = proposta: não entra no scheduler
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'activity_steps_activity_fk',
      columns: [table.activityId, table.userId],
      foreignColumns: [activities.id, activities.userId],
    }).onDelete('cascade'),
    unique('activity_steps_id_user_key').on(table.id, table.userId),
    index('activity_steps_user_activity_idx').on(table.userId, table.activityId),
    // Nulo passa num CHECK: a estimativa pode faltar, mas nunca sair da faixa.
    check('activity_steps_estimated_minutes_range', sql`${table.estimatedMinutes} between 1 and 480`),
    check('activity_steps_actual_minutes_range', sql`${table.actualMinutes} >= 0`),
    check('activity_steps_difficulty_values', sql`${table.difficulty} in ('leve', 'media', 'pesada')`),
    check('activity_steps_status_values', sql`${table.status} in ('pendente', 'em_andamento', 'concluida')`),
    check('activity_steps_confidence_values', sql`${table.confidence} in ('alta', 'media', 'baixa')`),
    check('etapa_aprovada_tem_estimativa', sql`${table.approvedAt} is null or ${table.estimatedMinutes} is not null`),
  ],
);

/** Append-only: um gatilho (migration 0002) recusa UPDATE e DELETE direto; o DELETE em cascata passa. */
export const executionLogs = pgTable(
  'execution_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    stepId: uuid('step_id').notNull(),
    userId: uuid('user_id').notNull(),
    sessionKey: uuid('session_key').notNull(), // gerada no cliente ao abrir o registro; repetida, não soma de novo (P7)
    reason: text('reason', {
      enum: [
        'faltou_tempo',
        'mais_dificil_que_esperado',
        'compromisso_inesperado',
        'cansaco',
        'mudanca_prioridade',
        'outro',
      ],
    }),
    note: text('note'),
    plannedMinutes: integer('planned_minutes').notNull(), // o que faltava da estimativa antes da sessão (P3)
    actualMinutes: integer('actual_minutes').notNull(), // minutos desta sessão: o incremento, não o total
    loggedAt: timestamp('logged_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'execution_logs_step_fk',
      columns: [table.stepId, table.userId],
      foreignColumns: [activitySteps.id, activitySteps.userId],
    }).onDelete('cascade'),
    unique('execution_logs_user_session_key').on(table.userId, table.sessionKey),
    index('execution_logs_step_user_idx').on(table.stepId, table.userId),
    check(
      'execution_logs_reason_values',
      sql`${table.reason} in ('faltou_tempo', 'mais_dificil_que_esperado', 'compromisso_inesperado', 'cansaco', 'mudanca_prioridade', 'outro')`,
    ),
    check('execution_logs_planned_minutes_range', sql`${table.plannedMinutes} >= 0`),
    check('execution_logs_actual_minutes_range', sql`${table.actualMinutes} between 1 and 480`),
  ],
);
