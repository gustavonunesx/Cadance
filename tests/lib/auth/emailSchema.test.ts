import { describe, it, expect } from 'vitest';
import { emailSchema } from '@/lib/auth/emailSchema';

describe('emailSchema', () => {
  it('tira os espaços das pontas e põe em minúsculas', () => {
    expect(emailSchema.parse('  Dono@Exemplo.COM ')).toBe('dono@exemplo.com');
  });

  it('recusa o que não é e-mail, com a mensagem em pt-BR', () => {
    for (const input of ['', 'sem-arroba', 'a@b', null, 42]) {
      const result = emailSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.success ? '' : result.error.issues[0].message).toBe('Informe um e-mail válido.');
    }
  });
});
