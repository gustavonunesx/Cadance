import { describe, it, expect } from 'vitest';
import { buildSchedulerInput } from '@/lib/planning/buildSchedulerInput';
import { DEFAULT_SCHEDULER_CONFIG, generateSchedule } from '@/lib/scheduler';
import type { AvailabilitySlot } from '@/lib/scheduler';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

/** Terça-feira. */
const TODAY = '2026-12-08';
const THURSDAY_MORNING: AvailabilitySlot[] = [{ weekday: 4, period: 'manha', hours: 2, isPeak: false }];

describe('buildSchedulerInput (SPEC-ATV §7)', () => {
  it('atividade pausada ou concluída fica fora, mesmo com etapa aprovada pendente', () => {
    const activities = [
      activityWithSteps({ id: 'ativa', status: 'ativo', steps: [stepRecord({ id: 's1' })] }),
      activityWithSteps({ id: 'pausada', status: 'pausado', steps: [stepRecord({ id: 's2' })] }),
      activityWithSteps({ id: 'concluida', status: 'concluido', steps: [stepRecord({ id: 's3' })] }),
    ];

    const input = buildSchedulerInput(activities, THURSDAY_MORNING, TODAY);

    expect(input.projects.map((project) => project.id)).toEqual(['ativa']);
  });

  it('os projetos só têm etapas aprovadas', () => {
    const activity = activityWithSteps({
      steps: [stepRecord({ id: 'aprovada' }), stepRecord({ id: 'proposta', orderIndex: 1, approvedAt: null })],
    });

    const input = buildSchedulerInput([activity], THURSDAY_MORNING, TODAY);

    expect(input.projects.flatMap((project) => project.tasks.map((task) => task.id))).toEqual(['aprovada']);
  });

  it('usa a configuração padrão e repassa o hoje e a disponibilidade como vieram', () => {
    const input = buildSchedulerInput([], THURSDAY_MORNING, TODAY);

    expect(input.config).toBe(DEFAULT_SCHEDULER_CONFIG);
    expect(input.today).toBe(TODAY);
    expect(input.availability).toBe(THURSDAY_MORNING);
  });

  it('o generateSchedule agenda só a etapa aprovada, no primeiro período livre', () => {
    const activity = activityWithSteps({
      steps: [
        stepRecord({ id: 'aprovada', estimatedMinutes: 60 }),
        stepRecord({ id: 'proposta', orderIndex: 1, estimatedMinutes: 30, approvedAt: null }),
      ],
    });

    const result = generateSchedule(buildSchedulerInput([activity], THURSDAY_MORNING, TODAY));

    expect(result.blocks).toEqual([{ taskId: 'aprovada', date: '2026-12-10', period: 'manha', minutes: 60 }]);
  });
});
