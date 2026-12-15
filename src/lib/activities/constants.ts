import type { Difficulty, Priority } from '@/lib/scheduler';

// Os mesmos valores dos CHECK do banco (SPEC-ATV §6).
export const CATEGORIES = ['estudo', 'academico', 'cliente', 'pessoal'] as const;
export const PRIORITIES = ['alta', 'media', 'baixa'] as const satisfies readonly Priority[];
export const DIFFICULTIES = ['leve', 'media', 'pesada'] as const satisfies readonly Difficulty[];
export const CONFIDENCES = ['alta', 'media', 'baixa'] as const;
export const ACTIVITY_STATUSES = ['ativo', 'pausado', 'concluido'] as const;
export const STEP_STATUSES = ['pendente', 'em_andamento', 'concluida'] as const;

/** Faixa de minutos de uma estimativa de etapa e de uma sessão. */
export const MIN_STEP_MINUTES = 1;
export const MAX_STEP_MINUTES = 480;
/** Etapas por plano. */
export const MAX_STEPS = 20;

/** Menor prazo aceito: antes disso é engano de digitação, e o ano 0000 o Postgres recusa. */
export const MIN_DEADLINE = '2000-01-01';

// Limites de texto, em caracteres.
export const MAX_ACTIVITY_TITLE = 120;
export const MAX_DESCRIPTION = 2000;
export const MAX_CLIENT_LABEL = 80;
export const MAX_STEP_TITLE = 200;
