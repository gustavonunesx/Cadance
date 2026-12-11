import { describe, it, expect } from 'vitest';
import { EXECUTION_REASONS, executionLogSchema } from '@/lib/execution/schema';

const session = {
  stepId: crypto.randomUUID(),
  sessionKey: crypto.randomUUID(), // V8: o mesmo gerador que o navegador usa
  sessionMinutes: 30,
  completed: false,
  reason: null,
  note: null,
};

/** Primeira mensagem de erro, ou null se o registro é válido. */
function messageFor(patch: object): string | null {
  const result = executionLogSchema.safeParse({ ...session, ...patch });
  return result.success ? null : result.error.issues[0].message;
}

describe('executionLogSchema', () => {
  it('aceita a sessão sem motivo nem nota', () => {
    expect(executionLogSchema.safeParse(session).data).toEqual(session);
  });

  it('aceita cada motivo da lista e recusa os outros', () => {
    for (const reason of EXECUTION_REASONS) expect(messageFor({ reason })).toBeNull();
    expect(messageFor({ reason: 'preguica' })).toBe('Motivo inválido.');
  });

  it('só aceita minutos inteiros entre 1 e 480', () => {
    for (const sessionMinutes of [0, 481, 1.5, '30', null]) {
      expect(messageFor({ sessionMinutes })).toBe('Informe de 1 a 480 minutos.');
    }
    for (const sessionMinutes of [1, 480]) expect(messageFor({ sessionMinutes })).toBeNull();
  });

  it('apara a nota, troca a vazia por nulo e a limita a 500 caracteres', () => {
    const noteFor = (note: string) => executionLogSchema.safeParse({ ...session, note }).data?.note;

    expect(noteFor('  Parei cedo ')).toBe('Parei cedo');
    expect(noteFor('   ')).toBeNull();
    expect(messageFor({ note: 'a'.repeat(500) })).toBeNull();
    expect(messageFor({ note: 'a'.repeat(501) })).toBe('A nota aceita até 500 caracteres.');
  });

  it('recusa id de etapa e chave de sessão que não são uuid, e "concluída" que não é booleano', () => {
    expect(messageFor({ stepId: 'abc' })).toBe('Etapa inválida.');
    expect(messageFor({ sessionKey: 'abc' })).toBe('Registro inválido.');
    expect(messageFor({ completed: 'sim' })).toBe('Registro inválido.');
    expect(executionLogSchema.safeParse(null).error?.issues[0].message).toBe('Registro inválido.');
  });

  it('descarta chaves a mais: usuário e tempo planejado nunca vêm do navegador (P3)', () => {
    const result = executionLogSchema.safeParse({ ...session, userId: 'outro-usuario', plannedMinutes: 1 });

    expect(result.data).toEqual(session);
  });
});
