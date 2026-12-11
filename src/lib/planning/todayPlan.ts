import type { AvailabilitySlot, Period, SchedulerResult } from '@/lib/scheduler';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { PERIODS } from '@/lib/availability/constants';
import { weekdayOf } from '@/lib/dates';
import { indexStepsById } from './buildSchedulerInput';

/** `source`: hoje só existe 'interno'; o Google Calendar acrescenta 'externo' na mesma lista (SPEC-ATV §8). */
export interface TodayBlock {
  source: 'interno';
  stepId: string;
  activityId: string;
  activityTitle: string;
  stepTitle: string;
  minutes: number;
}

export interface TodayPeriod {
  period: Period;
  availableMinutes: number;
  plannedMinutes: number;
  blocks: TodayBlock[];
}

/**
 * Só o dia de hoje, em ordem cronológica. A folga é `availableMinutes - plannedMinutes`.
 * Período sem horas e sem bloco não aparece.
 */
export function buildTodayPlan(
  result: SchedulerResult,
  activities: readonly ActivityWithSteps[],
  availability: readonly AvailabilitySlot[],
  today: string,
): TodayPeriod[] {
  const steps = indexStepsById(activities);
  const weekday = weekdayOf(today);
  const todayBlocks = result.blocks.filter((block) => block.date === today);

  return PERIODS.map((period): TodayPeriod => {
    const slot = availability.find((item) => item.weekday === weekday && item.period === period);
    const blocks = todayBlocks
      .filter((block) => block.period === period)
      .flatMap(({ taskId, minutes }): TodayBlock[] => {
        const found = steps.get(taskId);
        if (found === undefined) return [];
        const { activity, step } = found;
        return [
          {
            source: 'interno',
            stepId: taskId,
            activityId: activity.id,
            activityTitle: activity.title,
            stepTitle: step.title,
            minutes,
          },
        ];
      });
    return {
      period,
      availableMinutes: Math.round((slot?.hours ?? 0) * 60),
      plannedMinutes: blocks.reduce((sum, block) => sum + block.minutes, 0),
      blocks,
    };
  }).filter((item) => item.availableMinutes > 0 || item.blocks.length > 0);
}
