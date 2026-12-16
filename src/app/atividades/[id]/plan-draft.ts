import type { z } from 'zod';
import { MAX_STEP_MINUTES, MIN_STEP_MINUTES } from '@/lib/activities/constants';
import type { activityPlanSchema } from '@/lib/activities/schema';
import type { ActivityWithSteps, StepRecord } from '@/lib/activities/types';

/** O rascunho do formulário de revisão e as conversões dele (puro, sem React). */

export interface DraftStep {
  /** Chave da lista: o id da etapa, ou um provisório nas novas. */
  key: string;
  id: string | null;
  title: string;
  /** O texto do campo; vazio = sem estimativa. */
  minutes: string;
  approved: boolean;
  /** Veio sem estimativa e o dono ainda não mexeu em "Aprovar" (ver `editDraftStep`). */
  awaitsEstimate?: boolean;
}

export interface Draft {
  priority: ActivityWithSteps['priority'];
  /** '' = sem prazo. */
  deadline: string;
  /** Os ids com que o rascunho foi montado, inclusive os das etapas removidas depois (ver `saveActivityPlan`). */
  loadedStepIds: string[];
  steps: DraftStep[];
}

export function toDraft({ priority, deadline, steps, planSavedAt }: ActivityWithSteps): Draft {
  // A14: numa proposta nunca salva, quem tem estimativa já vem marcada. Depois vale o que está gravado, senão uma
  // etapa desmarcada voltaria para o cronograma no próximo salvamento.
  const isNewProposal = planSavedAt === null;
  return {
    priority,
    deadline: deadline ?? '',
    loadedStepIds: steps.map((step) => step.id),
    steps: steps.map((step) => ({
      key: step.id,
      id: step.id,
      title: step.title,
      minutes: step.estimatedMinutes === null ? '' : String(step.estimatedMinutes),
      approved: isNewProposal ? step.estimatedMinutes !== null : step.approvedAt !== null,
      awaitsEstimate: step.estimatedMinutes === null,
    })),
  };
}

/**
 * `true` quando o rascunho foi montado com outras etapas que as gravadas agora (ids diferentes ou em outra ordem).
 * Acontece depois de salvar: as etapas novas voltam do servidor com id, e o rascunho tem de ser refeito a partir delas.
 * Com `id: null` elas iriam como novas outra vez, e o 2º "Aprovar plano" voltaria `plan_outdated`.
 */
export function isDraftStale(draft: Draft, steps: readonly StepRecord[]): boolean {
  return draft.loadedStepIds.join('|') !== steps.map((step) => step.id).join('|');
}

function isValidEstimate(minutes: string): boolean {
  const value = Number(minutes);
  return Number.isInteger(value) && value >= MIN_STEP_MINUTES && value <= MAX_STEP_MINUTES;
}

/**
 * Aplica o que o dono mudou numa etapa. Numa proposta nunca salva, a primeira estimativa válida numa etapa que veio sem
 * estimativa já marca "Aprovar" (A14); sem isso, salvar daria certo com a etapa fora do cronograma. Só uma vez, e nunca
 * depois de o dono mexer na caixa. `isNeverSaved` vem do que está gravado agora: o rascunho não é refeito a cada save.
 */
export function editDraftStep(draft: Draft, key: string, changes: Partial<DraftStep>, isNeverSaved: boolean): Draft {
  function edit(step: DraftStep): DraftStep {
    const next = { ...step, ...changes };
    if (changes.approved !== undefined) return { ...next, awaitsEstimate: false };
    if (!isNeverSaved || !next.awaitsEstimate || !isValidEstimate(next.minutes)) return next;
    return { ...next, approved: true, awaitsEstimate: false };
  }
  return { ...draft, steps: draft.steps.map((step) => (step.key === key ? edit(step) : step)) };
}

/** O que vai para a action, ainda por validar: texto que não é número vira `NaN`, que o schema recusa. */
export function toPlanPayload({ steps, ...draft }: Draft): z.input<typeof activityPlanSchema> {
  return {
    ...draft,
    steps: steps.map(({ id, title, minutes, approved }) => ({
      id,
      title,
      estimatedMinutes: minutes.trim() === '' ? null : Number(minutes),
      approved,
    })),
  };
}

export interface DraftSummary {
  /** Etapas marcadas e com estimativa válida: as que "Aprovar plano" manda para o cronograma. */
  approved: number;
  /** Todas as etapas do rascunho. */
  total: number;
  /** Soma dos minutos das `approved`. */
  minutes: number;
}

/** O que "Aprovar plano" vai mandar para o cronograma: etapas marcadas e com estimativa válida (a mesma regra de `isValidEstimate`). */
export function summarizeDraft(draft: Draft): DraftSummary {
  const counted = draft.steps.filter((step) => step.approved && isValidEstimate(step.minutes));
  return {
    approved: counted.length,
    total: draft.steps.length,
    minutes: counted.reduce((sum, step) => sum + Number(step.minutes), 0),
  };
}

/** P5: com todas as etapas aprovadas concluídas, a tela sugere concluir; quem conclui é o dono. */
export function shouldSuggestConclusion({ status, steps }: ActivityWithSteps): boolean {
  const approved = steps.filter((step) => step.approvedAt !== null);
  return status !== 'concluido' && approved.length > 0 && approved.every((step) => step.status === 'concluida');
}
