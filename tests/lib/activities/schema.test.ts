import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import { activityPlanSchema, newActivitySchema } from '@/lib/activities/schema';

/** Primeira mensagem de erro, ou null se o valor é válido. */
function firstMessage(schema: z.ZodType, input: unknown): string | null {
  const result = schema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

const activity = { title: 'Estudar Drizzle', description: '', category: 'estudo', clientLabel: '', deadline: '' };
const newStep = { id: null, title: 'Ler a documentação', estimatedMinutes: 60, approved: true };
const plan = { priority: 'alta', deadline: null, loadedStepIds: [], steps: [newStep] };

describe('newActivitySchema', () => {
  const messageFor = (patch: object): string | null => firstMessage(newActivitySchema, { ...activity, ...patch });

  it('apara o título e troca descrição, cliente e prazo vazios por nulo', () => {
    const result = newActivitySchema.safeParse({ ...activity, title: '  Estudar Drizzle ' });

    expect(result.data).toEqual({
      title: 'Estudar Drizzle',
      description: null,
      category: 'estudo',
      clientLabel: null,
      deadline: null,
    });
  });

  it('exige um título de até 120 caracteres', () => {
    expect(messageFor({ title: '   ' })).toBe('Informe o título.');
    expect(messageFor({ title: 'a'.repeat(121) })).toBe('O título aceita até 120 caracteres.');
    expect(messageFor({ title: 'a'.repeat(120) })).toBeNull();
  });

  it('recusa categoria desconhecida', () => {
    expect(messageFor({ category: 'trabalho' })).toBe('Escolha uma categoria.');
  });

  it('só aceita como prazo uma data que existe, em AAAA-MM-DD', () => {
    expect(messageFor({ deadline: '2026-02-30' })).toBe('Prazo inválido.');
    expect(messageFor({ deadline: '20/12/2026' })).toBe('Prazo inválido.');
    expect(newActivitySchema.safeParse({ ...activity, deadline: '2026-12-20' }).data?.deadline).toBe('2026-12-20');
  });

  it('recusa prazo anterior a 2000-01-01, no cadastro e na revisão (o Postgres nem aceita o ano 0000)', () => {
    for (const deadline of ['0000-01-01', '1999-12-31']) {
      expect(messageFor({ deadline }), deadline).toBe('Prazo inválido.');
      expect(firstMessage(activityPlanSchema, { ...plan, deadline }), deadline).toBe('Prazo inválido.');
    }
    expect(messageFor({ deadline: '2000-01-01' })).toBeNull();
  });

  it('guarda o nome do cliente (até 80 caracteres) só na categoria cliente', () => {
    const labelFor = (category: string) =>
      newActivitySchema.safeParse({ ...activity, category, clientLabel: 'ACME' }).data?.clientLabel;

    expect(labelFor('cliente')).toBe('ACME');
    expect(labelFor('estudo')).toBeNull();
    expect(messageFor({ category: 'cliente', clientLabel: 'a'.repeat(81) })).toBe(
      'O nome do cliente aceita até 80 caracteres.',
    );
  });

  it('limita a descrição a 2000 caracteres', () => {
    expect(messageFor({ description: 'a'.repeat(2001) })).toBe('A descrição aceita até 2000 caracteres.');
  });

  it('descarta chaves a mais: um `userId` vindo do navegador não chega à saída', () => {
    const result = newActivitySchema.safeParse({ ...activity, userId: 'outro-usuario', user_id: 'outro-usuario' });

    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('userId');
    expect(result.data).not.toHaveProperty('user_id');
  });
});

describe('activityPlanSchema', () => {
  const messageFor = (patch: object): string | null => firstMessage(activityPlanSchema, { ...plan, ...patch });

  it('aceita etapa existente e etapa nova, aprovada com estimativa e não aprovada sem', () => {
    const existingId = crypto.randomUUID();
    const input = {
      ...plan,
      loadedStepIds: [existingId],
      steps: [
        { ...newStep, id: existingId },
        { id: null, title: 'Escrever o exemplo', estimatedMinutes: null, approved: false },
      ],
    };

    expect(activityPlanSchema.safeParse(input).data).toEqual(input);
  });

  it('exige a lista de ids com que o formulário abriu', () => {
    const tooMany = Array.from({ length: 21 }, () => crypto.randomUUID());

    for (const loadedStepIds of [undefined, 'abc', ['abc'], [null], tooMany]) {
      expect(messageFor({ loadedStepIds }), JSON.stringify(loadedStepIds) ?? 'ausente').toBe('Plano inválido.');
    }
  });

  it('exige estimativa em toda etapa aprovada', () => {
    expect(messageFor({ steps: [{ ...newStep, estimatedMinutes: null }] })).toBe(
      'Toda etapa aprovada precisa de uma estimativa entre 1 e 480 minutos.',
    );
  });

  it('só aceita minutos inteiros entre 1 e 480', () => {
    const withMinutes = (estimatedMinutes: number) => messageFor({ steps: [{ ...newStep, estimatedMinutes }] });

    for (const minutes of [0, 481, 12.5]) expect(withMinutes(minutes)).toBe('Use minutos inteiros entre 1 e 480.');
    for (const minutes of [1, 480]) expect(withMinutes(minutes)).toBeNull();
  });

  it('exige de 1 a 20 etapas', () => {
    const stepList = (length: number) => Array.from({ length }, () => newStep);

    expect(messageFor({ steps: [] })).toBe('O plano precisa de pelo menos uma etapa.');
    expect(messageFor({ steps: stepList(21) })).toBe('O plano aceita até 20 etapas.');
    // Várias etapas novas (id nulo) não contam como repetidas.
    expect(messageFor({ steps: stepList(20) })).toBeNull();
  });

  it('recusa a mesma etapa duas vezes', () => {
    const step = { ...newStep, id: crypto.randomUUID() };

    expect(messageFor({ steps: [step, step] })).toBe('Há etapas repetidas no plano.');
  });

  it('recusa id que não é uuid, título de etapa vazio ou longo demais e prioridade desconhecida', () => {
    expect(messageFor({ steps: [{ ...newStep, id: 'abc' }] })).toBe('Etapa inválida.');
    expect(messageFor({ steps: [{ ...newStep, title: '  ' }] })).toBe('Dê um título a cada etapa.');
    expect(messageFor({ steps: [{ ...newStep, title: 'a'.repeat(201) }] })).toBe(
      'O título de cada etapa aceita até 200 caracteres.',
    );
    expect(messageFor({ priority: 'urgente' })).toBe('Prioridade inválida.');
  });
});
