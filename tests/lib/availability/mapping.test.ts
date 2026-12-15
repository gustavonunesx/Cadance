import { describe, it, expect } from 'vitest';
import { DEFAULT_SCHEDULER_CONFIG, generateSchedule } from '@/lib/scheduler';
import { rowsToSlots, slotsToRows } from '@/lib/availability/mapping';
import type { AvailabilityRow } from '@/lib/availability/mapping';

function row(weekday: number, period: AvailabilityRow['period'], hours: number, isPeak = false): AvailabilityRow {
  return { weekday, period, hours, isPeak };
}

// Ordem do contrato: dia 0 (domingo) a 6 (sábado); em cada dia, manhã, tarde, noite.
const EXPECTED_ORDER = [
  '0-manha', '0-tarde', '0-noite',
  '1-manha', '1-tarde', '1-noite',
  '2-manha', '2-tarde', '2-noite',
  '3-manha', '3-tarde', '3-noite',
  '4-manha', '4-tarde', '4-noite',
  '5-manha', '5-tarde', '5-noite',
  '6-manha', '6-tarde', '6-noite',
];

describe('rowsToSlots', () => {
  it('sem linhas: devolve 21 slots zerados, de domingo a sábado e de manhã a noite', () => {
    const slots = rowsToSlots([]);

    expect(slots.map((slot) => `${slot.weekday}-${slot.period}`)).toEqual(EXPECTED_ORDER);
    expect(slots.every((slot) => slot.hours === 0 && slot.isPeak === false)).toBe(true);
  });

  it('ordena manhã, tarde e noite mesmo quando o banco devolve em ordem alfabética', () => {
    // `order by period` alfabético daria manha, noite, tarde.
    const slots = rowsToSlots([row(1, 'manha', 1), row(1, 'noite', 3), row(1, 'tarde', 2)]);

    const monday = slots.filter((slot) => slot.weekday === 1).map((slot) => [slot.period, slot.hours]);
    expect(monday).toEqual([['manha', 1], ['tarde', 2], ['noite', 3]]);
  });

  it('ordena por dia da semana, de domingo (0) a sábado (6), qualquer que seja a ordem de entrada', () => {
    const slots = rowsToSlots([row(6, 'manha', 6), row(0, 'manha', 0.5), row(3, 'manha', 3)]);

    expect(slots.filter((slot) => slot.period === 'manha').map((slot) => slot.hours)).toEqual([0.5, 0, 0, 3, 0, 0, 6]);
  });

  it('linha ausente vira horas 0 e sem pico, sem afetar as linhas presentes', () => {
    const slots = rowsToSlots([row(3, 'tarde', 2, true)]);

    expect(slots.find((slot) => slot.weekday === 3 && slot.period === 'tarde')).toEqual({
      weekday: 3,
      period: 'tarde',
      hours: 2,
      isPeak: true,
    });
    const others = slots.filter((slot) => !(slot.weekday === 3 && slot.period === 'tarde'));
    expect(others).toHaveLength(20);
    expect(others.every((slot) => slot.hours === 0 && slot.isPeak === false)).toBe(true);
  });

  it('mantém horas fracionadas e a marca de pico', () => {
    const slots = rowsToSlots([row(2, 'manha', 0.5), row(2, 'noite', 1.5, true)]);

    expect(slots.find((slot) => slot.weekday === 2 && slot.period === 'manha')?.hours).toBe(0.5);
    expect(slots.find((slot) => slot.weekday === 2 && slot.period === 'noite')).toEqual({
      weekday: 2,
      period: 'noite',
      hours: 1.5,
      isPeak: true,
    });
  });

  it('os slots são aceitos pelo scheduler: quinta (weekday 4) vira bloco numa quinta', () => {
    // 2026-08-19 é quarta; 2026-08-20 é quinta (weekday 4, com 0 = domingo).
    const availability = rowsToSlots([row(4, 'manha', 2)]);

    const result = generateSchedule({
      today: '2026-08-19',
      projects: [
        {
          id: 'P',
          deadline: null,
          priority: 'media',
          createdAt: '2026-08-01',
          tasks: [
            {
              id: 'T',
              projectId: 'P',
              orderIndex: 0,
              estimatedMinutes: 60,
              actualMinutes: 0,
              difficulty: 'media',
              done: false,
            },
          ],
        },
      ],
      availability,
      config: DEFAULT_SCHEDULER_CONFIG,
    });

    expect(availability).toHaveLength(21);
    expect(result.feasible).toBe(true);
    expect(result.blocks).toEqual([{ taskId: 'T', date: '2026-08-20', period: 'manha', minutes: 60 }]);
  });
});

describe('slotsToRows', () => {
  it('é o inverso: rowsToSlots(slotsToRows(slots)) devolve os mesmos 21 slots', () => {
    const slots = rowsToSlots([row(1, 'manha', 1), row(1, 'tarde', 2.5, true), row(6, 'noite', 12)]);

    expect(rowsToSlots(slotsToRows(slots))).toEqual(slots);
  });

  it('devolve só weekday, period, hours e isPeak: um `userId` que viaje no slot não vira coluna (o dono vem da sessão)', () => {
    // Slots "envenenados": além do contrato, carregam o dono. Entram por uma variável (não por um literal)
    // para o TypeScript aceitar as propriedades a mais, como os dados que chegam do navegador.
    const poisoned = rowsToSlots([]).map((slot) => ({ ...slot, userId: 'outro-usuario', user_id: 'outro-usuario' }));

    const rows = slotsToRows(poisoned);

    expect(rows).toHaveLength(21);
    for (const item of rows) {
      expect(item).not.toHaveProperty('userId');
      expect(item).not.toHaveProperty('user_id');
      expect(Object.keys(item).sort()).toEqual(['hours', 'isPeak', 'period', 'weekday']);
    }
  });
});
