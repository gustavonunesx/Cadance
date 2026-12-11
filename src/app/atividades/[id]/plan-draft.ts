import type { z } from 'zod';
import type { activityPlanSchema } from '@/lib/activities/schema';
import type { ActivityWithSteps } from '@/lib/activities/types';

/** O rascunho do formulário de revisão e as conversões dele (puro, sem React). */

export interface DraftStep {
  /** Chave da lista: o id da etapa, ou um provisório nas novas. */
  key: string;
  id: string | null;
  title: string;
  /** O texto do campo; vazio = sem estimativa. */
  minutes: string;
  approved: boolean;
}

export interface Draft {
  priority: ActivityWithSteps['priority'];
  /** '' = sem prazo. */
  deadline: string;
  /** Os ids com que o rascunho foi montado, inclusive os das etapas removidas depois (ver `saveActivityPlan`). */
  loadedStepIds: string[];
  steps: DraftStep[];
}

export function toDraft({ priority, deadline, steps }: ActivityWithSteps): Draft {
  // A14: numa proposta nova, quem tem estimativa já vem marcada. Depois vale o que está gravado, senão uma etapa
  // desmarcada voltaria para o cronograma no próximo salvamento.
  const isNewProposal = steps.every((step) => step.approvedAt === null && step.actualMinutes === 0);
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
    })),
  };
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

/** P5: com todas as etapas aprovadas concluídas, a tela sugere concluir; quem conclui é o dono. */
export function shouldSuggestConclusion({ status, steps }: ActivityWithSteps): boolean {
  const approved = steps.filter((step) => step.approvedAt !== null);
  return status !== 'concluido' && approved.length > 0 && approved.every((step) => step.status === 'concluida');
}
