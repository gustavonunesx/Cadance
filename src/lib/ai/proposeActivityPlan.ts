import type { ActivityProposal, Category } from '@/lib/activities/types';
import { parseProposal } from './schema';

export interface ActivityPlanInput {
  title: string;
  description: string | null;
  category: Category;
}

/** O que o pedido à IA devolveu, já sem tipos do SDK. */
export type ModelReply =
  | { kind: 'text'; text: string }
  | { kind: 'refused' }
  | { kind: 'truncated' }
  | { kind: 'error'; detail: string };

export type ProposalRequester = (input: ActivityPlanInput) => Promise<ModelReply>;

export type ProposalOutcome =
  | { source: 'ia'; proposal: ActivityProposal }
  | { source: 'manual'; proposal: ActivityProposal; reason: string };

/** A chamada e mais uma, quando a resposta vem fora do formato (SPEC-ATV §7). */
const MAX_ATTEMPTS = 2;

/** Sem a IA (P2): uma etapa com o título da atividade e sem estimativa, para o dono dividir e estimar. */
export function manualProposal(input: ActivityPlanInput): ActivityProposal {
  return {
    justification: null,
    steps: [{ title: input.title, estimatedMinutes: null, difficulty: 'media', confidence: null }],
  };
}

/** Nunca lança (SPEC-ATV §8): toda falha vira a proposta manual, com o motivo (que pode ir para o log). */
export async function proposeActivityPlan(
  input: ActivityPlanInput,
  requester: ProposalRequester | null,
): Promise<ProposalOutcome> {
  const manual = (reason: string): ProposalOutcome => ({ source: 'manual', proposal: manualProposal(input), reason });

  if (requester === null) return manual('sem chave da API');
  try {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const reply = await requester(input);
      if (reply.kind === 'refused') return manual('recusa');
      // Sem nova tentativa: o SDK já repetiu o que valia a pena.
      if (reply.kind === 'error') return manual(`erro da API (${reply.detail})`);
      const proposal = reply.kind === 'text' ? parseProposal(reply.text) : null;
      if (proposal !== null) return { source: 'ia', proposal };
    }
  } catch {
    return manual('erro inesperado');
  }
  return manual('resposta malformada');
}
