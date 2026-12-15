import { z } from 'zod';
import {
  CATEGORIES,
  MAX_ACTIVITY_TITLE,
  MAX_CLIENT_LABEL,
  MAX_DESCRIPTION,
  MAX_STEP_MINUTES,
  MAX_STEP_TITLE,
  MAX_STEPS,
  MIN_DEADLINE,
  MIN_STEP_MINUTES,
  PRIORITIES,
} from './constants';

// COPY PROVISÓRIA — confirmar com o dono (P16).
const MISSING_TITLE = 'Informe o título.';
const MISSING_STEP_TITLE = 'Dê um título a cada etapa.';
const INVALID_DEADLINE = 'Prazo inválido.';
const INVALID_STEP = 'Etapa inválida.';
const INVALID_MINUTES = `Use minutos inteiros entre ${MIN_STEP_MINUTES} e ${MAX_STEP_MINUTES}.`;
const MISSING_ESTIMATE = `Toda etapa aprovada precisa de uma estimativa entre ${MIN_STEP_MINUTES} e ${MAX_STEP_MINUTES} minutos.`;
const INVALID_PLAN = 'Plano inválido.';

// A mensagem vai também em `z.iso.date` e no `refine`: quando só o formato ou a faixa falha, o Zod devolve o erro do
// membro, não o da união. Datas 'AAAA-MM-DD' se comparam como texto.
const deadlineDateSchema = z.iso
  .date({ error: INVALID_DEADLINE })
  .refine((value) => value >= MIN_DEADLINE, { error: INVALID_DEADLINE });
const deadlineSchema = z
  .union([deadlineDateSchema, z.literal(''), z.null()], { error: INVALID_DEADLINE })
  .transform((value) => (value === '' ? null : value));

/** Texto que pode ficar em branco: aparado, e vazio vira nulo. Serve também à nota da sessão (T5). */
export function optionalText(
  maxLength: number,
  invalid: string,
  tooLong: string,
): z.ZodType<string | null, string | null> {
  return z
    .string({ error: invalid })
    .trim()
    .max(maxLength, { error: tooLong })
    .nullable()
    .transform((value) => (value === '' ? null : value));
}

/** O cadastro (SPEC-ATV §8). A prioridade nasce `media` e muda na revisão. */
export const newActivitySchema = z
  .object(
    {
      title: z
        .string({ error: MISSING_TITLE })
        .trim()
        .min(1, { error: MISSING_TITLE })
        .max(MAX_ACTIVITY_TITLE, { error: `O título aceita até ${MAX_ACTIVITY_TITLE} caracteres.` }),
      description: optionalText(
        MAX_DESCRIPTION,
        'Descrição inválida.',
        `A descrição aceita até ${MAX_DESCRIPTION} caracteres.`,
      ),
      category: z.enum(CATEGORIES, { error: 'Escolha uma categoria.' }),
      clientLabel: optionalText(
        MAX_CLIENT_LABEL,
        'Nome do cliente inválido.',
        `O nome do cliente aceita até ${MAX_CLIENT_LABEL} caracteres.`,
      ),
      deadline: deadlineSchema,
    },
    { error: 'Atividade inválida.' },
  )
  // O nome do cliente só vale na categoria `cliente` (A13).
  .transform((activity) => ({
    ...activity,
    clientLabel: activity.category === 'cliente' ? activity.clientLabel : null,
  }));

const planStepSchema = z.object(
  {
    /** Nulo = etapa nova, adicionada na revisão. */
    id: z.uuid({ error: INVALID_STEP }).nullable(),
    title: z
      .string({ error: MISSING_STEP_TITLE })
      .trim()
      .min(1, { error: MISSING_STEP_TITLE })
      .max(MAX_STEP_TITLE, { error: `O título de cada etapa aceita até ${MAX_STEP_TITLE} caracteres.` }),
    estimatedMinutes: z
      .int({ error: INVALID_MINUTES })
      .min(MIN_STEP_MINUTES, { error: INVALID_MINUTES })
      .max(MAX_STEP_MINUTES, { error: INVALID_MINUTES })
      .nullable(),
    approved: z.boolean({ error: INVALID_STEP }),
  },
  { error: INVALID_STEP },
);

type PlanStep = z.output<typeof planStepSchema>;

function hasUniqueIds(steps: readonly PlanStep[]): boolean {
  const ids = steps.flatMap((step) => (step.id === null ? [] : [step.id]));
  return new Set(ids).size === ids.length;
}

function approvedStepsHaveEstimate(steps: readonly PlanStep[]): boolean {
  return steps.every((step) => !step.approved || step.estimatedMinutes !== null);
}

/** O plano que o dono aprova (A8): prioridade, prazo e a lista ordenada de etapas. */
export const activityPlanSchema = z.object(
  {
    priority: z.enum(PRIORITIES, { error: 'Prioridade inválida.' }),
    deadline: deadlineSchema,
    /** Os ids de etapa com que o formulário foi carregado (o que a tela manda: ver `saveActivityPlan`). */
    loadedStepIds: z
      .array(z.uuid({ error: INVALID_PLAN }), { error: INVALID_PLAN })
      .max(MAX_STEPS, { error: INVALID_PLAN }),
    steps: z
      .array(planStepSchema, { error: INVALID_PLAN })
      .min(1, { error: 'O plano precisa de pelo menos uma etapa.' })
      .max(MAX_STEPS, { error: `O plano aceita até ${MAX_STEPS} etapas.` })
      .refine(hasUniqueIds, { error: 'Há etapas repetidas no plano.' })
      .refine(approvedStepsHaveEstimate, { error: MISSING_ESTIMATE }),
  },
  { error: INVALID_PLAN },
);

export type NewActivity = z.output<typeof newActivitySchema>;
export type ActivityPlan = z.output<typeof activityPlanSchema>;
