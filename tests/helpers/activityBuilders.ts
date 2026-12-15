import type { ActivityWithSteps, StepRecord } from '@/lib/activities/types';

const FIXTURE_INSTANT = '2026-12-01T12:00:00Z';

/** Etapa aprovada e pendente, de 60 min, sem tempo registrado. */
export function stepRecord(overrides: Partial<StepRecord> = {}): StepRecord {
  return {
    id: 'step-1',
    activityId: 'activity-1',
    orderIndex: 0,
    title: 'Etapa de teste',
    estimatedMinutes: 60,
    actualMinutes: 0,
    difficulty: 'media',
    status: 'pendente',
    needsClarification: false,
    confidence: 'media',
    approvedAt: new Date(FIXTURE_INSTANT),
    ...overrides,
  };
}

/** Atividade ativa, de prioridade média, sem prazo, sem etapas e com o plano nunca salvo. */
export function activityWithSteps(overrides: Partial<ActivityWithSteps> = {}): ActivityWithSteps {
  return {
    id: 'activity-1',
    title: 'Atividade de teste',
    description: null,
    category: 'estudo',
    clientLabel: null,
    deadline: null,
    priority: 'media',
    status: 'ativo',
    aiJustification: null,
    createdAt: new Date(FIXTURE_INSTANT),
    planSavedAt: null,
    steps: [],
    ...overrides,
  };
}
