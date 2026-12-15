import { describe, it, expect } from 'vitest';
import { buildSchedulerInput } from '@/lib/planning/buildSchedulerInput';
import { checkForRisks } from '@/lib/planning/checkForRisks';
import type { ExecutionLogSample, RiskAlert, RiskInput } from '@/lib/planning/checkForRisks';
import { generateSchedule } from '@/lib/scheduler';
import type { InfeasibleProject, SchedulerResult } from '@/lib/scheduler';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

const TODAY = '2026-12-08';
/** 10h de hoje em São Paulo. */
const THIS_MORNING = new Date('2026-12-08T13:00:00Z');

const INFEASIBLE: InfeasibleProject = {
  projectId: 'A',
  deficitMinutes: 112,
  options: { esticarPrazoAte: '2026-12-09', adicionarMinutosPorDia: 56, cortarEscopoMinutos: 100 },
};

function schedulerResult(overrides: Partial<SchedulerResult> = {}): SchedulerResult {
  return { feasible: true, blocks: [], infeasibleProjects: [], projectedCompletion: {}, unestimatedTasks: [], ...overrides };
}

function risks(overrides: Partial<RiskInput> = {}): RiskAlert[] {
  return checkForRisks({
    result: schedulerResult(),
    activities: [],
    logs: [],
    today: TODAY,
    timeZone: 'America/Sao_Paulo',
    ...overrides,
  });
}

function log(overrides: Partial<ExecutionLogSample>): ExecutionLogSample {
  return { stepId: 'step-1', plannedMinutes: 60, actualMinutes: 60, loggedAt: THIS_MORNING, ...overrides };
}

describe('checkForRisks (SPEC-ATV §7, A9)', () => {
  it('repassa o projeto inviável com o título da atividade e as três saídas do scheduler', () => {
    const alerts = risks({
      result: schedulerResult({ feasible: false, infeasibleProjects: [INFEASIBLE] }),
      activities: [activityWithSteps({ id: 'A', title: 'Projeto X' })],
    });

    expect(alerts).toEqual([
      {
        kind: 'inviavel',
        activityId: 'A',
        activityTitle: 'Projeto X',
        deficitMinutes: 112,
        stretchDeadlineTo: '2026-12-09',
        addMinutesPerDay: 56,
        cutScopeMinutes: 100,
      },
    ]);
  });

  it.each([
    ['2026-12-08', '2026-12-09'],
    ['2026-12-09', null],
    ['2026-12-10', null],
  ])('prazo em %s e sugestão em 09/12: a data para esticar é %s', (deadline, stretchDeadlineTo) => {
    const alerts = risks({
      result: schedulerResult({ feasible: false, infeasibleProjects: [INFEASIBLE] }),
      activities: [activityWithSteps({ id: 'A', deadline })],
    });

    expect(alerts).toMatchObject([{ kind: 'inviavel', stretchDeadlineTo, addMinutesPerDay: 56, cutScopeMinutes: 100 }]);
  });

  it('com a rotina vazia o alerta continua, sem oferecer o próprio prazo como saída', () => {
    const steps = [stepRecord({ activityId: 'A', estimatedMinutes: 90 })];
    const activities = [activityWithSteps({ id: 'A', deadline: '2026-12-10', steps })];

    const result = generateSchedule(buildSchedulerInput(activities, [], TODAY));

    expect(risks({ result, activities })).toMatchObject([
      { kind: 'inviavel', deficitMinutes: 90, stretchDeadlineTo: null, addMinutesPerDay: 30, cutScopeMinutes: 90 },
    ]);
  });

  it('repassa as etapas que o scheduler deixou fora por falta de estimativa', () => {
    const alerts = risks({ result: schedulerResult({ unestimatedTasks: ['x'] }) });

    expect(alerts).toEqual([{ kind: 'sem_estimativa', stepIds: ['x'] }]);
  });

  it('avisa a etapa aprovada e não concluída que chegou ao estimado, só em atividade ativa', () => {
    const reached = { estimatedMinutes: 90, actualMinutes: 90, status: 'em_andamento' } as const;
    const alerts = risks({
      activities: [
        activityWithSteps({
          id: 'A',
          title: 'Projeto X',
          steps: [
            stepRecord({ ...reached, title: 'Ler capítulo 2' }),
            stepRecord({ ...reached, actualMinutes: 89 }),
            stepRecord({ ...reached, actualMinutes: 120, status: 'concluida' }),
            stepRecord({ ...reached, actualMinutes: 120, approvedAt: null }),
          ],
        }),
        activityWithSteps({ id: 'P', status: 'pausado', steps: [stepRecord(reached)] }),
      ],
    });

    expect(alerts.filter((alert) => alert.kind === 'passou_do_estimado')).toEqual([
      {
        kind: 'passou_do_estimado',
        activityId: 'A',
        activityTitle: 'Projeto X',
        stepTitle: 'Ler capítulo 2',
        estimatedMinutes: 90,
        actualMinutes: 90,
      },
    ]);
  });

  it('só é divergência a sessão de hoje que passa de 1,5 vez o que faltava', () => {
    const activity = activityWithSteps({
      id: 'A',
      title: 'Projeto X',
      steps: [
        stepRecord({ id: 'acima', title: 'Ler capítulo 2' }),
        stepRecord({ id: 'no-limite' }),
        stepRecord({ id: 'sem-planejado' }),
        stepRecord({ id: 'ontem' }),
      ],
    });
    const alerts = risks({
      activities: [activity],
      logs: [
        log({ stepId: 'acima', actualMinutes: 91 }),
        log({ stepId: 'no-limite', actualMinutes: 90 }),
        log({ stepId: 'sem-planejado', plannedMinutes: 0, actualMinutes: 45 }),
        // 23h30 do dia 7 em São Paulo, embora em UTC já seja dia 8.
        log({ stepId: 'ontem', actualMinutes: 200, loggedAt: new Date('2026-12-08T02:30:00Z') }),
      ],
    });

    expect(alerts.filter((alert) => alert.kind === 'divergencia')).toEqual([
      {
        kind: 'divergencia',
        activityId: 'A',
        activityTitle: 'Projeto X',
        stepTitle: 'Ler capítulo 2',
        plannedMinutes: 60,
        actualMinutes: 91,
      },
    ]);
  });

  it('não avisa divergência de atividade pausada ou concluída, mesmo com sessão de hoje', () => {
    const alerts = risks({
      activities: [
        activityWithSteps({ id: 'P', status: 'pausado', steps: [stepRecord({ id: 'pausada' })] }),
        activityWithSteps({ id: 'C', status: 'concluido', steps: [stepRecord({ id: 'feita', status: 'concluida' })] }),
      ],
      logs: [log({ stepId: 'pausada', actualMinutes: 200 }), log({ stepId: 'feita', actualMinutes: 200 })],
    });

    expect(alerts).toEqual([]);
  });

  it('não conta como pendente a etapa desaprovada que já foi concluída, mesmo sem tempo registrado', () => {
    const done = stepRecord({ approvedAt: null, status: 'concluida' });

    expect(risks({ activities: [activityWithSteps({ steps: [done] })] })).toEqual([]);
  });

  it('não conta como pendente a etapa desaprovada que já tem tempo registrado', () => {
    // É como o dono tira do cronograma uma etapa que não pode apagar (P14).
    const setAside = stepRecord({ approvedAt: null, actualMinutes: 30, status: 'em_andamento' });
    const proposed = stepRecord({ approvedAt: null });

    expect(risks({ activities: [activityWithSteps({ steps: [setAside] })] })).toEqual([]);
    expect(risks({ activities: [activityWithSteps({ steps: [setAside, proposed] })] })).toEqual([
      { kind: 'aguardando_aprovacao', pendingSteps: 1 },
    ]);
  });

  it('conta as etapas sem aprovação das atividades ativas, e não avisa quando não há', () => {
    const pending = stepRecord({ approvedAt: null });
    const alerts = risks({
      activities: [
        activityWithSteps({ id: 'A', steps: [stepRecord(), pending, pending] }),
        activityWithSteps({ id: 'B', steps: [pending] }),
        activityWithSteps({ id: 'P', status: 'pausado', steps: [pending] }),
      ],
    });

    expect(alerts).toEqual([{ kind: 'aguardando_aprovacao', pendingSteps: 3 }]);
    expect(risks({ activities: [activityWithSteps({ steps: [stepRecord()] })] })).toEqual([]);
  });

  it('ordena os alertas com a inviabilidade sempre primeiro', () => {
    const alerts = risks({
      result: schedulerResult({ feasible: false, infeasibleProjects: [INFEASIBLE], unestimatedTasks: ['x'] }),
      activities: [
        activityWithSteps({
          id: 'A',
          steps: [
            stepRecord({ id: 'estourada', actualMinutes: 100, status: 'em_andamento' }),
            stepRecord({ id: 'proposta', approvedAt: null }),
          ],
        }),
      ],
      logs: [log({ stepId: 'estourada', actualMinutes: 100 })],
    });

    expect(alerts.map((alert) => alert.kind)).toEqual([
      'inviavel',
      'passou_do_estimado',
      'divergencia',
      'aguardando_aprovacao',
      'sem_estimativa',
    ]);
  });
});
