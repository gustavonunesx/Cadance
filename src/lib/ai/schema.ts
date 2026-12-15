import { z } from 'zod';
import {
  CONFIDENCES,
  DIFFICULTIES,
  MAX_STEPS,
  MAX_STEP_MINUTES,
  MAX_STEP_TITLE,
  MIN_STEP_MINUTES,
} from '@/lib/activities/constants';
import type { ActivityProposal } from '@/lib/activities/types';

/**
 * Formato imposto à resposta (structured outputs, modo estrito da OpenAI: todo objeto com `additionalProperties:
 * false` e todos os campos em `required`; opcional é `anyOf` com `null`). Sem `minimum`/`maximum`/`maxItems` por
 * decisão do projeto: a faixa de minutos e o limite de etapas são checados em `parseProposal`, e assim só a etapa
 * com estimativa inválida é sinalizada (A3). O teste de conformidade em `tests/lib/ai/schema.test.ts` guarda isto.
 */
const STEP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    estimated_minutes: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    difficulty: { type: 'string', enum: [...DIFFICULTIES] },
    confidence: { type: 'string', enum: [...CONFIDENCES] },
  },
  required: ['title', 'estimated_minutes', 'difficulty', 'confidence'],
  additionalProperties: false,
};

export const PROPOSAL_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: { steps: { type: 'array', items: STEP_JSON_SCHEMA }, justification: { type: 'string' } },
  required: ['steps', 'justification'],
  additionalProperties: false,
};

const estimateSchema = z.int().min(MIN_STEP_MINUTES).max(MAX_STEP_MINUTES);

/** Texto que vai para o banco. O Postgres recusa U+0000 (erro 22021), então com ele a resposta é malformada. */
const storedTextSchema = z
  .string()
  .trim()
  .refine((value) => !value.includes('\u0000'));

const replyStepSchema = z.object({
  // Cortado no limite que a revisão aceita, contado como o Zod conta (code points: não parte um emoji).
  title: storedTextSchema
    .min(1)
    .transform((title) => Array.from(title).slice(0, MAX_STEP_TITLE).join('').trimEnd()),
  // Validado à parte, etapa por etapa. Sem o `.optional()`, o Zod recusa a chave ausente e a resposta inteira cai.
  estimated_minutes: z.unknown().optional(),
  difficulty: z.enum(DIFFICULTIES),
  confidence: z.enum(CONFIDENCES),
});

const replySchema = z.object({
  steps: z.array(replyStepSchema).min(1).max(MAX_STEPS),
  justification: storedTextSchema,
});

/**
 * Resposta → proposta (SPEC-ATV §7): estimativa fora de 1..480, ausente ou de outro tipo deixa só aquela etapa
 * sem estimativa; título longo é cortado; qualquer outro desvio devolve `null` (resposta malformada, que ganha nova
 * tentativa).
 */
export function parseProposal(text: string): ActivityProposal | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null; // não é JSON, ou veio cortado
  }
  const parsed = replySchema.safeParse(json);
  if (!parsed.success) return null;
  return {
    justification: parsed.data.justification === '' ? null : parsed.data.justification,
    steps: parsed.data.steps.map((step) => {
      const estimate = estimateSchema.safeParse(step.estimated_minutes);
      return {
        title: step.title,
        estimatedMinutes: estimate.success ? estimate.data : null,
        difficulty: step.difficulty,
        confidence: step.confidence,
      };
    }),
  };
}
