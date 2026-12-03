import { describe, it, expect } from 'vitest';
import { rowsToSlots } from '@/lib/availability/mapping';
import { availabilitySchema } from '@/lib/availability/schema';
import type { AvailabilitySlot } from '@/lib/scheduler';

const zeroWeek = (): AvailabilitySlot[] => rowsToSlots([]);

function withSlot(
  slots: AvailabilitySlot[],
  weekday: number,
  period: AvailabilitySlot['period'],
  patch: Partial<AvailabilitySlot>,
): AvailabilitySlot[] {
  return slots.map((slot) => (slot.weekday === weekday && slot.period === period ? { ...slot, ...patch } : slot));
}

/** Primeira mensagem de erro, ou null se o valor é válido. */
function firstMessage(input: unknown): string | null {
  const result = availabilitySchema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

describe('availabilitySchema', () => {
  it('aceita 21 períodos únicos com horas válidas', () => {
    const slots = zeroWeek().map((slot) => ({
      ...slot,
      hours: slot.period === 'manha' ? 1 : slot.period === 'tarde' ? 2 : 3,
    }));

    const result = availabilitySchema.safeParse(slots);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toHaveLength(21);
  });

  it('aceita a rotina toda zerada (primeira gravação)', () => {
    expect(firstMessage(zeroWeek())).toBeNull();
  });

  it('descarta chaves a mais: um `userId` vindo do navegador não chega à saída e a validação passa', () => {
    const slots: unknown[] = zeroWeek();
    slots[0] = { ...zeroWeek()[0], userId: 'outro-usuario' };

    const result = availabilitySchema.safeParse(slots);

    expect(result.success).toBe(true);
    expect(result.success && result.data[0]).not.toHaveProperty('userId');
  });

  it.each([
    { hours: 0.25, message: 'Use passos de 30 minutos.' },
    { hours: -0.5, message: 'As horas não podem ser negativas.' },
    { hours: 12.5, message: 'Cada período aceita no máximo 12 horas.' },
    { hours: 13, message: 'Cada período aceita no máximo 12 horas.' },
    { hours: Number.NaN, message: 'Horas inválidas.' },
    { hours: Number.POSITIVE_INFINITY, message: 'Horas inválidas.' },
    { hours: Number.NEGATIVE_INFINITY, message: 'Horas inválidas.' },
  ])('recusa $hours h num período: $message', ({ hours, message }) => {
    expect(firstMessage(withSlot(zeroWeek(), 1, 'manha', { hours }))).toBe(message);
  });

  it('aceita os limites: 12 h num período e o menor passo, 0,5 h', () => {
    const slots = withSlot(withSlot(zeroWeek(), 1, 'manha', { hours: 12 }), 1, 'tarde', { hours: 0.5 });

    expect(firstMessage(slots)).toBeNull();
  });

  it('recusa um dia com mais de 24 h somadas', () => {
    const slots = withSlot(
      withSlot(withSlot(zeroWeek(), 1, 'manha', { hours: 12 }), 1, 'tarde', { hours: 12 }),
      1,
      'noite',
      { hours: 0.5 },
    );

    expect(firstMessage(slots)).toBe('Um dia não pode passar de 24 horas.');
  });

  it('aceita um dia com exatamente 24 h', () => {
    const slots = withSlot(withSlot(zeroWeek(), 1, 'manha', { hours: 12 }), 1, 'tarde', { hours: 12 });

    expect(firstMessage(slots)).toBeNull();
  });

  it.each([
    { what: 'um texto no lugar da lista', input: 'x' },
    { what: '21 itens que não são períodos', input: Array(21).fill(null) },
  ])('recusa $what com mensagem em pt-BR', ({ input }) => {
    expect(firstMessage(input)).toBe('Rotina inválida.');
  });

  it('recusa menos de 21 períodos', () => {
    expect(firstMessage(zeroWeek().slice(0, 20))).toBe('A rotina precisa ter 21 períodos (7 dias × 3).');
  });

  it('recusa mais de 21 períodos', () => {
    expect(firstMessage([...zeroWeek(), zeroWeek()[0]])).toBe('A rotina precisa ter 21 períodos (7 dias × 3).');
  });

  it('recusa o mesmo (dia, período) repetido mesmo com 21 itens', () => {
    const slots = zeroWeek();
    slots[20] = { ...slots[0] };

    expect(firstMessage(slots)).toBe('Há períodos repetidos na rotina.');
  });

  it('recusa dia da semana fora de 0 a 6', () => {
    expect(firstMessage(withSlot(zeroWeek(), 0, 'manha', { weekday: 7 }))).toBe('Dia da semana inválido.');
  });

  it('recusa período desconhecido', () => {
    const slots: unknown[] = zeroWeek();
    slots[0] = { ...zeroWeek()[0], period: 'madrugada' };

    expect(firstMessage(slots)).toBe('Período inválido.');
  });

  it('recusa marca de pico que não é booleana', () => {
    const slots: unknown[] = zeroWeek();
    slots[0] = { ...zeroWeek()[0], isPeak: 'sim' };

    expect(firstMessage(slots)).toBe('Marca de pico inválida.');
  });
});
