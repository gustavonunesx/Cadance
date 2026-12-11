import { describe, it, expect } from 'vitest';
import { parseEnv } from '@/lib/envSchema';

const VALID_ENV = {
  DATABASE_URL: 'postgresql://postgres:senha@exemplo.proxy.rlwy.net:5432/railway',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  RESEND_API_KEY: 're_chave_de_teste',
  EMAIL_FROM: 'Cadence <onboarding@resend.dev>',
};

/** Mensagem do erro lançado por `parseEnv`, ou '' se não lançou. */
function messageOf(source: Record<string, string | undefined>): string {
  try {
    parseEnv(source);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return '';
}

describe('parseEnv', () => {
  it('aceita um ambiente completo e devolve os valores', () => {
    expect(parseEnv(VALID_ENV)).toEqual(VALID_ENV);
  });

  it('lista todas as variáveis que faltam numa só mensagem', () => {
    const message = messageOf({});
    for (const name of Object.keys(VALID_ENV)) expect(message).toContain(name);
  });

  it('recusa segredo com menos de 32 caracteres', () => {
    expect(messageOf({ ...VALID_ENV, BETTER_AUTH_SECRET: 'curto' })).toContain('pelo menos 32 caracteres');
  });

  it('recusa DATABASE_URL que não é uma URL do Postgres', () => {
    expect(messageOf({ ...VALID_ENV, DATABASE_URL: 'mysql://usuario:senha@host:3306/banco' })).toContain('postgres');
  });

  it('aceita o ambiente sem ANTHROPIC_API_KEY (a chave da IA é opcional)', () => {
    expect(parseEnv(VALID_ENV).ANTHROPIC_API_KEY).toBeUndefined();
  });

  it('trata ANTHROPIC_API_KEY vazia ou só com espaços como ausente', () => {
    expect(parseEnv({ ...VALID_ENV, ANTHROPIC_API_KEY: '' }).ANTHROPIC_API_KEY).toBeUndefined();
    expect(parseEnv({ ...VALID_ENV, ANTHROPIC_API_KEY: '   ' }).ANTHROPIC_API_KEY).toBeUndefined();
  });

  it('apara os espaços em volta de ANTHROPIC_API_KEY', () => {
    expect(parseEnv({ ...VALID_ENV, ANTHROPIC_API_KEY: ' sk-ant-teste ' }).ANTHROPIC_API_KEY).toBe('sk-ant-teste');
  });
});
