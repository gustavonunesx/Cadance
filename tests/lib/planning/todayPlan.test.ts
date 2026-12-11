import { describe, it, expect } from 'vitest';
import { buildSchedulerInput } from '@/lib/planning/buildSchedulerInput';
import { buildTodayPlan } from '@/lib/planning/todayPlan';
import { generateSchedule } from '@/lib/scheduler';
import type { AvailabilitySlot, Period, ScheduleBlock, SchedulerResult } from '@/lib/scheduler';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

/** Terça-feira (weekday 2). */
const TODAY = '2026-12-08';

function slot(weekday: number, period: Period, hours: number): AvailabilitySlot {
  return { weekday, period, hours, isPeak: false };
}

function resultWith(blocks: ScheduleBlock[]): SchedulerResult {
  return { feasible: true, blocks, infeasibleProjects: [], projectedCompletion: {}, unestimatedTasks: [] };
}

describe('buildTodayPlan (SPEC-ATV §8, tela Hoje)', () => {
  it('traz só os blocos de hoje, em ordem de período, com os títulos e a origem', () => {
    const activities = [
      activityWithSteps({ id: 'A', title: 'Cálculo', steps: [stepRecord({ id: 'a1', title: 'Lista 3' })] }),
      activityWithSteps({ id: 'B', title: 'Site', steps: [stepRecord({ id: 'b1', title: 'Layout' })] }),
    ];
    const result = resultWith([
      { taskId: 'b1', date: TODAY, period: 'noite', minutes: 30 },
      { taskId: 'a1', date: TODAY, period: 'manha', minutes: 45 },
      { taskId: 'b1', date: TODAY, period: 'tarde', minutes: 20 },
      { taskId: 'a1', date: '2026-12-09', period: 'manha', minutes: 15 },
    ]);
    const availability = [slot(2, 'manha', 1), slot(2, 'tarde', 1), slot(2, 'noite', 1)];

    const periods = buildTodayPlan(result, activities, availability, TODAY);

    expect(periods.map((item) => item.period)).toEqual(['manha', 'tarde', 'noite']);
    expect(periods.flatMap((item) => item.blocks)).toEqual([
      { source: 'interno', stepId: 'a1', activityId: 'A', activityTitle: 'Cálculo', stepTitle: 'Lista 3', minutes: 45 },
      { source: 'interno', stepId: 'b1', activityId: 'B', activityTitle: 'Site', stepTitle: 'Layout', minutes: 20 },
      { source: 'interno', stepId: 'b1', activityId: 'B', activityTitle: 'Site', stepTitle: 'Layout', minutes: 30 },
    ]);
  });

  it('mostra as horas livres de hoje e a soma planejada, com a folga do scheduler sobrando', () => {
    const activities = [
      activityWithSteps({
        steps: [
          stepRecord({ id: 's1', estimatedMinutes: 40 }),
          stepRecord({ id: 's2', orderIndex: 1, estimatedMinutes: 300 }),
        ],
      }),
    ];
    // A quarta (3) tem outras horas: só a terça de hoje pode contar.
    const availability = [slot(2, 'manha', 2), slot(3, 'manha', 5)];
    const result = generateSchedule(buildSchedulerInput(activities, availability, TODAY));

    const periods = buildTodayPlan(result, activities, availability, TODAY);

    // 40 + 56 = 96 planejados de 120 livres: os 24 de diferença são a folga de 20%.
    expect(periods).toMatchObject([{ period: 'manha', availableMinutes: 120, plannedMinutes: 96 }]);
    expect(periods.flatMap((item) => item.blocks.map((block) => block.minutes))).toEqual([40, 56]);
  });

  it('esconde o período sem horas e sem bloco; um dia sem nada vira lista vazia', () => {
    const availability = [slot(2, 'manha', 0), slot(2, 'tarde', 1), slot(2, 'noite', 0)];

    expect(buildTodayPlan(resultWith([]), [], availability, TODAY)).toEqual([
      { period: 'tarde', availableMinutes: 60, plannedMinutes: 0, blocks: [] },
    ]);
    // Na quarta não há horário nenhum.
    expect(buildTodayPlan(resultWith([]), [], availability, '2026-12-09')).toEqual([]);
  });
});
