import { describe, it, expect } from 'vitest';
import { PERIODS, WEEKDAYS } from '@/lib/availability/constants';
import {
  canStepDown,
  canStepUp,
  cellsToSlots,
  dayMinutes,
  findCell,
  isDirty,
  isRoutineEmpty,
  slotsToCells,
  stepCell,
  togglePeak,
  weekdayAtPosition,
} from '@/lib/availability/grid';
import type { RoutineCells } from '@/lib/availability/grid';
import { rowsToSlots } from '@/lib/availability/mapping';
import { availabilitySchema } from '@/lib/availability/schema';
import type { Period } from '@/lib/scheduler';

const emptyCells = (): RoutineCells => slotsToCells(rowsToSlots([]));

/** Aperta o + `times` vezes na célula pedida (para sozinho na trava). */
function raise(cells: RoutineCells, weekday: number, period: Period, times: number): RoutineCells {
  let current = cells;
  for (let press = 0; press < times; press++) current = stepCell(current, weekday, period, 'up');
  return current;
}

describe('grade da rotina (minutos)', () => {
  it('findCell acha a célula de cada (dia, período)', () => {
    const cells = emptyCells();
    for (const weekday of WEEKDAYS) {
      for (const period of PERIODS) {
        const cell = findCell(cells, weekday, period);
        expect([cell.weekday, cell.period]).toEqual([weekday, period]);
      }
    }
  });

  it('canStepDown só quando há minutos para tirar', () => {
    const cells = emptyCells();

    expect(canStepDown(cells, 1, 'manha')).toBe(false);
    expect(canStepDown(raise(cells, 1, 'manha', 1), 1, 'manha')).toBe(true);
  });

  it('canStepUp trava quando o período chega a 12 h (720 min)', () => {
    const cells = emptyCells();

    expect(canStepUp(raise(cells, 1, 'manha', 23), 1, 'manha')).toBe(true); // 690 min
    expect(canStepUp(raise(cells, 1, 'manha', 24), 1, 'manha')).toBe(false); // 720 min
  });

  it('canStepUp trava quando o dia chega a 24 h, mesmo com o período abaixo de 12 h', () => {
    const full = raise(raise(emptyCells(), 1, 'manha', 24), 1, 'tarde', 24); // 720 + 720

    expect(dayMinutes(full, 1)).toBe(1440);
    expect(canStepUp(full, 1, 'noite')).toBe(false);
    expect(canStepUp(full, 2, 'noite')).toBe(true); // outro dia não é afetado
  });

  it('stepCell sobe 30 min só na célula pedida e não altera a entrada', () => {
    const cells = emptyCells();

    const next = stepCell(cells, 2, 'tarde', 'up');

    expect(findCell(next, 2, 'tarde').minutes).toBe(30);
    expect(next.filter((cell) => cell.minutes !== 0)).toHaveLength(1);
    expect(findCell(cells, 2, 'tarde').minutes).toBe(0);
  });

  it('stepCell desce 30 min', () => {
    const cells = raise(emptyCells(), 4, 'noite', 3); // 90 min

    expect(findCell(stepCell(cells, 4, 'noite', 'down'), 4, 'noite').minutes).toBe(60);
  });

  it('stepCell bloqueado devolve a mesma referência (nada muda)', () => {
    const cells = emptyCells();
    expect(stepCell(cells, 0, 'manha', 'down')).toBe(cells);

    const max = raise(cells, 0, 'manha', 24);
    expect(stepCell(max, 0, 'manha', 'up')).toBe(max);
  });

  it('togglePeak liga e desliga só a célula pedida', () => {
    const on = togglePeak(emptyCells(), 5, 'manha');

    expect(findCell(on, 5, 'manha').isPeak).toBe(true);
    expect(on.filter((cell) => cell.isPeak)).toHaveLength(1);
    expect(findCell(togglePeak(on, 5, 'manha'), 5, 'manha').isPeak).toBe(false);
  });

  it('weekdayAtPosition: segunda é 1 e domingo (última posição na tela) é 0', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(weekdayAtPosition)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('converte minutos da tela em horas do contrato (e de volta)', () => {
    const cells = raise(emptyCells(), 1, 'manha', 3); // 90 min

    const slots = cellsToSlots(cells);

    expect(slots.find((slot) => slot.weekday === 1 && slot.period === 'manha')?.hours).toBe(1.5);
    expect(slotsToCells(slots)).toEqual(cells);
  });

  it('isDirty detecta mudança de minutos e de pico, e voltar ao salvo deixa de ser mudança', () => {
    const saved = emptyCells();

    expect(isDirty(saved, saved)).toBe(false);
    expect(isDirty(raise(saved, 1, 'manha', 1), saved)).toBe(true);
    expect(isDirty(togglePeak(saved, 1, 'manha'), saved)).toBe(true);
    expect(isDirty(stepCell(raise(saved, 1, 'manha', 1), 1, 'manha', 'down'), saved)).toBe(false);
  });

  it('isRoutineEmpty: tudo zerado e sem pico é "nada salvo"; qualquer minuto ou pico não é', () => {
    const cells = emptyCells();

    expect(isRoutineEmpty(cells)).toBe(true);
    expect(isRoutineEmpty(raise(cells, 3, 'tarde', 1))).toBe(false);
    expect(isRoutineEmpty(togglePeak(cells, 3, 'tarde'))).toBe(false);
  });

  it('a grade nunca produz um estado que o schema do servidor recuse', () => {
    let cells = emptyCells();
    for (const weekday of WEEKDAYS) {
      for (const period of PERIODS) {
        for (let press = 0; press < 100; press++) {
          const next = stepCell(cells, weekday, period, 'up');
          if (next === cells) break;
          cells = next;
          expect(availabilitySchema.safeParse(cellsToSlots(cells)).success).toBe(true);
        }
      }
    }

    // Cada dia termina cheio: manhã 12 h + tarde 12 h; a noite fica sem espaço (24 h por dia).
    for (const weekday of WEEKDAYS) {
      expect(findCell(cells, weekday, 'manha').minutes).toBe(720);
      expect(findCell(cells, weekday, 'tarde').minutes).toBe(720);
      expect(findCell(cells, weekday, 'noite').minutes).toBe(0);
    }
  });
});
