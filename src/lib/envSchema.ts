import { z } from 'zod';

const MIN_SECRET_LENGTH = 32;

function requiredString(name: string) {
  return z
    .string({
      error: (issue) => (issue.input === undefined ? `${name} não está definida.` : `${name} é inválida.`),
    })
    .min(1, { error: `${name} está vazia.` });
}

function isPostgresUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'postgres:' || protocol === 'postgresql:';
  } catch {
    return false;
  }
}

const envSchema = z.object({
  DATABASE_URL: requiredString('DATABASE_URL').refine(isPostgresUrl, {
    error: 'DATABASE_URL deve ser uma URL postgres:// ou postgresql://.',
  }),
  BETTER_AUTH_SECRET: requiredString('BETTER_AUTH_SECRET').min(MIN_SECRET_LENGTH, {
    error: `BETTER_AUTH_SECRET precisa ter pelo menos ${MIN_SECRET_LENGTH} caracteres.`,
  }),
  BETTER_AUTH_URL: z.url({ error: 'BETTER_AUTH_URL deve ser uma URL (ex.: http://localhost:3000).' }),
  RESEND_API_KEY: requiredString('RESEND_API_KEY'),
  EMAIL_FROM: requiredString('EMAIL_FROM'),
  // Opcional (A4): sem chave, o cadastro usa a proposta manual e o login segue funcionando.
  ANTHROPIC_API_KEY: z.string().optional().transform((value) => value?.trim() || undefined),
});

export type Env = z.infer<typeof envSchema>;

/** Valida as variáveis de ambiente; falha cedo, listando todos os problemas de uma vez. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => `- ${issue.message}`).join('\n');
  throw new Error(`Variáveis de ambiente inválidas (veja .env.local.example):\n${problems}`);
}
