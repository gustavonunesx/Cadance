import type { SchedulerResult } from '@/lib/scheduler';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { dateInTimeZone } from '@/lib/dates';
import { indexStepsById } from './buildSchedulerInput';

export interface ExecutionLogSample {
  stepId: string;
  plannedMinutes: number;
  actualMinutes: number;
  loggedAt: Date;
}

export type RiskAlert =
  | {
      kind: 'inviavel';
      activityId: string;
      activityTitle: string;
      deficitMinutes: number;
      stretchDeadlineTo: string;
      addMinutesPerDay: number;
      cutScopeMinutes: number;
    }
  | {
      kind: 'passou_do_estimado';
      activityId: string;
      activityTitle: string;
      stepTitle: string;
      estimatedMinutes: number;
      actualMinutes: number;
    }
  | {
      kind: 'divergencia';
      activityId: string;
      activityTitle: string;
      stepTitle: string;
      plannedMinutes: number;
      actualMinutes: number;
    }
  | { kind: 'aguardando_aprovacao'; pendingSteps: number }
  | { kind: 'sem_estimativa'; stepIds: string[] };

/** `logs` são os recentes; só os de `today` (no fuso dado) contam. */
export interface RiskInput {
  result: SchedulerResult;
  activities: readonly ActivityWithSteps[];
  logs: readonly ExecutionLogSample[];
  today: string;
  timeZone: string;
}

/** Acima de planejado × 1,5 a sessão é "divergência grande" (SPEC-ATV §7, A9). */
export const LARGE_DIVERGENCE_RATIO = 1.5;

function infeasibleAlerts(result: SchedulerResult, activities: readonly ActivityWithSteps[]): RiskAlert[] {
  const titles = new Map(activities.map((activity) => [activity.id, activity.title]));
  return result.infeasibleProjects.map(({ projectId, deficitMinutes, options }): RiskAlert => ({
    kind: 'inviavel',
    activityId: projectId,
    // O resultado sai destas mesmas atividades; o '' só existe para o alerta nunca sumir.
    activityTitle: titles.get(projectId) ?? '',
    deficitMinutes,
    stretchDeadlineTo: options.esticarPrazoAte,
    addMinutesPerDay: options.adicionarMinutosPorDia,
    cutScopeMinutes: options.cortarEscopoMinutos,
  }));
}

/** Etapa aprovada, não concluída, com o tempo real no estimado ou acima dele. */
function overrunAlerts(activeActivities: readonly ActivityWithSteps[]): RiskAlert[] {
  return activeActivities.flatMap((activity) =>
    activity.steps.flatMap((step): RiskAlert[] => {
      const { title: stepTitle, estimatedMinutes, actualMinutes } = step;
      if (step.approvedAt === null || step.status === 'concluida') return [];
      if (estimatedMinutes === null || actualMinutes < estimatedMinutes) return [];
      return [
        {
          kind: 'passou_do_estimado',
          activityId: activity.id,
          activityTitle: activity.title,
          stepTitle,
          estimatedMinutes,
          actualMinutes,
        },
      ];
    }),
  );
}

/** Só o lado de "levou mais": uma sessão menor que o planejado não é divergência. */
function divergenceAlerts(
  logs: readonly ExecutionLogSample[],
  activeActivities: readonly ActivityWithSteps[],
): RiskAlert[] {
  const steps = indexStepsById(activeActivities);
  return logs.flatMap(({ stepId, plannedMinutes, actualMinutes }): RiskAlert[] => {
    const found = steps.get(stepId);
    if (found === undefined || plannedMinutes <= 0) return [];
    if (actualMinutes <= plannedMinutes * LARGE_DIVERGENCE_RATIO) return [];
    return [
      {
        kind: 'divergencia',
        activityId: found.activity.id,
        activityTitle: found.activity.title,
        stepTitle: found.step.title,
        plannedMinutes,
        actualMinutes,
      },
    ];
  });
}

/**
 * O que ficou fora do cronograma por falta de aprovação (P15). Desaprovada com tempo registrado não conta: é como o
 * dono tira do cronograma uma etapa que não pode apagar (P14).
 */
function pendingApprovalAlerts(activeActivities: readonly ActivityWithSteps[]): RiskAlert[] {
  const pendingSteps = activeActivities
    .flatMap((activity) => activity.steps)
    .filter((step) => step.approvedAt === null && step.actualMinutes === 0).length;
  return pendingSteps === 0 ? [] : [{ kind: 'aguardando_aprovacao', pendingSteps }];
}

function unestimatedAlerts({ unestimatedTasks }: SchedulerResult): RiskAlert[] {
  return unestimatedTasks.length === 0 ? [] : [{ kind: 'sem_estimativa', stepIds: unestimatedTasks }];
}

/** Determinístico, sem IA. A ordem da lista é a da tela: a inviabilidade vem sempre primeiro. */
export function checkForRisks({ result, activities, logs, today, timeZone }: RiskInput): RiskAlert[] {
  const activeActivities = activities.filter((activity) => activity.status === 'ativo');
  const todayLogs = logs.filter((log) => dateInTimeZone(log.loggedAt, timeZone) === today);

  return [
    ...infeasibleAlerts(result, activities),
    ...overrunAlerts(activeActivities),
    ...divergenceAlerts(todayLogs, activeActivities),
    ...pendingApprovalAlerts(activeActivities),
    ...unestimatedAlerts(result),
  ];
}
