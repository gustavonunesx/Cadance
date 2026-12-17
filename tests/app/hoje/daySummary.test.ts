import { describe, expect, it } from 'vitest';
import { findNextBlock, summarizeDay } from '@/app/hoje/day-summary';
import type { TodayBlock, TodayPeriod } from '@/lib/planning';
import type { Period } from '@/lib/scheduler';

function block(stepId: string, minutes: number): TodayBlock {
  return {
    source: 'interno',
    stepId,
    activityId: 'atividade-1',
    activityTitle: 'Projeto X',
    stepTitle: `Etapa ${stepId}`,
    minutes,
  };
}

/** Um período do plano de hoje; o planejado é a soma dos blocos, como em `buildTodayPlan`. */
function period(name: Period, availableMinutes: number, blocks: TodayBlock[] = []): TodayPeriod {
  return {
    period: name,
    availableMinutes,
    plannedMinutes: blocks.reduce((sum, item) => sum + item.minutes, 0),
    blocks,
  };
}

describe('summarizeDay (o cartão "Folga do dia")', () => {
  it('soma os períodos: livre, planejado, folga e o quanto do livre já está planejado', () => {
    const periods = [
      period('manha', 60, [block('a', 40)]),
      period('tarde', 120, [block('b', 90)]),
      period('noite', 180, [block('c', 90), block('d', 50)]),
    ];

    expect(summarizeDay(periods)).toEqual({
      availableMinutes: 360,
      plannedMinutes: 270,
      slackMinutes: 90,
      plannedPercent: 75,
    });
  });

  it('arredonda o percentual para o inteiro mais próximo', () => {
    expect(summarizeDay([period('manha', 120, [block('a', 40)])]).plannedPercent).toBe(33); // 33,3%
    expect(summarizeDay([period('manha', 120, [block('a', 80)])]).plannedPercent).toBe(67); // 66,7%
  });

  it('períodos sem bloco: nada planejado, a folga é tudo o que está livre e a barra fica vazia', () => {
    const periods = [period('manha', 60), period('tarde', 120)];

    expect(summarizeDay(periods)).toEqual({
      availableMinutes: 180,
      plannedMinutes: 0,
      slackMinutes: 180,
      plannedPercent: 0,
    });
  });

  it('o percentual vai a 100 quando o planejado alcança o livre, e nunca passa disso', () => {
    expect(summarizeDay([period('manha', 60, [block('a', 60)])]).plannedPercent).toBe(100);
    expect(summarizeDay([period('manha', 60, [block('a', 90)])]).plannedPercent).toBe(100);
  });

  it('sem horas livres não divide por zero: tudo zero, percentual 0', () => {
    const empty = { availableMinutes: 0, plannedMinutes: 0, slackMinutes: 0, plannedPercent: 0 };

    expect(summarizeDay([])).toEqual(empty);
    expect(summarizeDay([period('manha', 0)])).toEqual(empty);
  });
});

describe('findNextBlock (a "próxima" etapa do dia)', () => {
  it('é a primeira etapa do primeiro período que tem bloco, pulando os períodos vazios', () => {
    const first = block('a', 30);
    const periods = [
      period('manha', 60),
      period('tarde', 120, [first, block('b', 30)]),
      period('noite', 60, [block('c', 30)]),
    ];

    expect(findNextBlock(periods)).toBe(first);
  });

  it('com a mesma etapa em dois períodos, devolve o bloco do primeiro (a tela compara o objeto, não o stepId)', () => {
    const morning = block('a', 96);
    const afternoon = block('a', 96);

    const next = findNextBlock([period('manha', 120, [morning]), period('tarde', 120, [afternoon])]);

    expect(next).toBe(morning);
    expect(next).not.toBe(afternoon);
  });

  it('é null quando nenhum período tem bloco, ou quando não há períodos', () => {
    expect(findNextBlock([period('manha', 60), period('tarde', 60)])).toBeNull();
    expect(findNextBlock([])).toBeNull();
  });
});
