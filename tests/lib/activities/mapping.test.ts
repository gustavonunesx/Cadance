import { describe, it, expect } from 'vitest';
import { toProject } from '@/lib/activities/mapping';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

describe('toProject (tabela do SPEC-ATV §7)', () => {
  it('mapeia a atividade para Project e a etapa aprovada para Task', () => {
    const activity = activityWithSteps({
      id: 'A',
      deadline: '2026-12-20',
      priority: 'alta',
      steps: [
        stepRecord({
          id: 'S',
          activityId: 'A',
          orderIndex: 2,
          estimatedMinutes: 90,
          actualMinutes: 25,
          difficulty: 'pesada',
          needsClarification: true,
        }),
      ],
    });

    expect(toProject(activity)).toEqual({
      id: 'A',
      deadline: '2026-12-20',
      priority: 'alta',
      createdAt: '2026-12-01T12:00:00.000Z',
      tasks: [
        {
          id: 'S',
          projectId: 'A',
          orderIndex: 2,
          estimatedMinutes: 90,
          actualMinutes: 25,
          difficulty: 'pesada',
          done: false,
          needsClarification: true,
        },
      ],
    });
  });

  it('só etapa aprovada vira Task: a proposta fica fora', () => {
    const activity = activityWithSteps({
      steps: [stepRecord({ id: 'aprovada' }), stepRecord({ id: 'proposta', approvedAt: null })],
    });

    expect(toProject(activity).tasks.map((task) => task.id)).toEqual(['aprovada']);
  });

  it('só `concluida` conta como feita', () => {
    const activity = activityWithSteps({
      steps: [
        stepRecord({ status: 'pendente' }),
        stepRecord({ status: 'em_andamento' }),
        stepRecord({ status: 'concluida' }),
      ],
    });

    expect(toProject(activity).tasks.map((task) => task.done)).toEqual([false, false, true]);
  });

  it('atividade sem etapa aprovada fica sem tarefas', () => {
    const activity = activityWithSteps({ steps: [stepRecord({ approvedAt: null })] });

    expect(toProject(activity).tasks).toEqual([]);
  });
});
