import { describe, expect, it, vi, type Mock } from 'vitest';
import {
  proposeActivityPlan,
  type ActivityPlanInput,
  type ModelReply,
  type ProposalRequester,
} from '@/lib/ai/proposeActivityPlan';

const INPUT: ActivityPlanInput = { title: 'Estudar Drizzle', description: null, category: 'estudo' };

const VALID: ModelReply = {
  kind: 'text',
  text: JSON.stringify({
    steps: [{ title: 'Ler os guias', estimated_minutes: 60, difficulty: 'leve', confidence: 'alta' }],
    justification: 'Uma leitura guiada basta.',
  }),
};
const MALFORMED: ModelReply = { kind: 'text', text: 'Claro! Aqui vão as etapas.' };

const MANUAL_PROPOSAL = {
  justification: null,
  steps: [{ title: 'Estudar Drizzle', estimatedMinutes: null, difficulty: 'media', confidence: null }],
};

/** Requisitante que devolve as respostas na ordem dada. */
function requesterReturning(...replies: ModelReply[]): Mock<ProposalRequester> {
  const requester = vi.fn<ProposalRequester>();
  for (const reply of replies) requester.mockResolvedValueOnce(reply);
  return requester;
}

describe('proposeActivityPlan', () => {
  it('usa a proposta da IA quando a resposta é válida', async () => {
    const requester = requesterReturning(VALID);

    await expect(proposeActivityPlan(INPUT, requester)).resolves.toEqual({
      source: 'ia',
      proposal: {
        justification: 'Uma leitura guiada basta.',
        steps: [{ title: 'Ler os guias', estimatedMinutes: 60, difficulty: 'leve', confidence: 'alta' }],
      },
    });
    expect(requester).toHaveBeenCalledTimes(1);
    expect(requester).toHaveBeenCalledWith(INPUT);
  });

  it('pede de novo quando a resposta vem malformada', async () => {
    const requester = requesterReturning(MALFORMED, VALID);

    await expect(proposeActivityPlan(INPUT, requester)).resolves.toMatchObject({ source: 'ia' });
    expect(requester).toHaveBeenCalledTimes(2);
  });

  it('cai na proposta manual depois de duas respostas malformadas', async () => {
    const requester = requesterReturning(MALFORMED, MALFORMED);

    await expect(proposeActivityPlan(INPUT, requester)).resolves.toEqual({
      source: 'manual',
      reason: 'resposta malformada',
      proposal: MANUAL_PROPOSAL,
    });
    expect(requester).toHaveBeenCalledTimes(2);
  });

  it('trata a resposta cortada como malformada', async () => {
    const requester = requesterReturning({ kind: 'truncated' }, { kind: 'truncated' });

    await expect(proposeActivityPlan(INPUT, requester)).resolves.toMatchObject({
      source: 'manual',
      reason: 'resposta malformada',
    });
    expect(requester).toHaveBeenCalledTimes(2);
  });

  it('desiste na primeira recusa, erro da API ou exceção, sem nunca lançar', async () => {
    const cases: [Mock<ProposalRequester>, string][] = [
      [requesterReturning({ kind: 'refused' }), 'recusa'],
      [requesterReturning({ kind: 'error', detail: 'HTTP 429' }), 'erro da API (HTTP 429)'],
      [vi.fn<ProposalRequester>().mockRejectedValue(new Error('falha')), 'erro inesperado'],
    ];

    for (const [requester, reason] of cases) {
      await expect(proposeActivityPlan(INPUT, requester)).resolves.toEqual({
        source: 'manual',
        reason,
        proposal: MANUAL_PROPOSAL,
      });
      expect(requester, reason).toHaveBeenCalledTimes(1);
    }
  });

  it('usa a proposta manual quando não há chave da API', async () => {
    await expect(proposeActivityPlan(INPUT, null)).resolves.toEqual({
      source: 'manual',
      reason: 'sem chave da API',
      proposal: MANUAL_PROPOSAL,
    });
  });
});
