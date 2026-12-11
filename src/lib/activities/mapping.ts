import type { Project, Task } from '@/lib/scheduler';
import type { ActivityWithSteps, StepRecord } from './types';

type SchedulableStep = StepRecord & { approvedAt: Date; estimatedMinutes: number };

/** Só etapa aprovada entra; o banco garante que aprovada tem estimativa (`etapa_aprovada_tem_estimativa`). */
function isSchedulable(step: StepRecord): step is SchedulableStep {
  return step.approvedAt !== null && step.estimatedMinutes !== null;
}

/** Tabela do SPEC-ATV §7. O scheduler não sabe que "atividade" existe. */
export function toProject(activity: ActivityWithSteps): Project {
  return {
    id: activity.id,
    deadline: activity.deadline,
    priority: activity.priority,
    createdAt: activity.createdAt.toISOString(),
    tasks: activity.steps.filter(isSchedulable).map(
      (step): Task => ({
        id: step.id,
        projectId: step.activityId,
        orderIndex: step.orderIndex,
        estimatedMinutes: step.estimatedMinutes,
        actualMinutes: step.actualMinutes,
        difficulty: step.difficulty,
        done: step.status === 'concluida',
        needsClarification: step.needsClarification,
      }),
    ),
  };
}
