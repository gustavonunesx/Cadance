import type { Difficulty, Priority } from '@/lib/scheduler';
import type { ACTIVITY_STATUSES, CATEGORIES, CONFIDENCES, STEP_STATUSES } from './constants';

export type Category = (typeof CATEGORIES)[number];
export type Confidence = (typeof CONFIDENCES)[number];
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];
export type StepStatus = (typeof STEP_STATUSES)[number];

/** Etapa como o app a lê (sem `user_id`). `approvedAt` nulo = proposta, fora do scheduler; `estimatedMinutes` nulo = sem estimativa. */
export interface StepRecord {
  id: string;
  activityId: string;
  orderIndex: number;
  title: string;
  estimatedMinutes: number | null;
  actualMinutes: number;
  difficulty: Difficulty;
  status: StepStatus;
  needsClarification: boolean;
  confidence: Confidence | null;
  approvedAt: Date | null;
}

export interface ActivityWithSteps {
  id: string;
  title: string;
  description: string | null;
  category: Category;
  clientLabel: string | null;
  /** 'YYYY-MM-DD' ou null. */
  deadline: string | null;
  priority: Priority;
  status: ActivityStatus;
  aiJustification: string | null;
  createdAt: Date;
  /** Nulo = proposta nunca salva: só então a revisão vem pré-marcada. */
  planSavedAt: Date | null;
  /** Em ordem de `orderIndex`. */
  steps: StepRecord[];
}

/** Proposta antes de virar linhas (da IA ou manual, P2). */
export interface ProposedStep {
  title: string;
  estimatedMinutes: number | null;
  difficulty: Difficulty;
  confidence: Confidence | null;
}

export interface ActivityProposal {
  steps: ProposedStep[];
  justification: string | null;
}
