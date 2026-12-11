import { DEFAULT_SCHEDULER_CONFIG } from '@/lib/scheduler';
import type { AvailabilitySlot, SchedulerInput } from '@/lib/scheduler';
import { toProject } from '@/lib/activities/mapping';
import type { ActivityWithSteps, StepRecord } from '@/lib/activities/types';

/** O caminho de volta: o scheduler e os logs só conhecem o id da etapa. */
export function indexStepsById(
  activities: readonly ActivityWithSteps[],
): Map<string, { activity: ActivityWithSteps; step: StepRecord }> {
  return new Map(
    activities.flatMap((activity) => activity.steps.map((step) => [step.id, { activity, step }] as const)),
  );
}

/** SPEC-ATV §7 (A5): só atividades `ativo`; dentro delas, só etapas aprovadas (`toProject`). Não lê nem grava nada. */
export function buildSchedulerInput(
  activities: readonly ActivityWithSteps[],
  availability: AvailabilitySlot[],
  today: string,
): SchedulerInput {
  return {
    today,
    projects: activities.filter((activity) => activity.status === 'ativo').map(toProject),
    availability,
    config: DEFAULT_SCHEDULER_CONFIG,
  };
}
