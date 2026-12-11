import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import type { ActivityPlanInput } from '@/lib/ai/proposeActivityPlan';
import { buildProposalParams, describeAiError, SYSTEM_PROMPT, toModelReply } from '@/lib/ai/request';
import { PROPOSAL_JSON_SCHEMA } from '@/lib/ai/schema';

const INPUT: ActivityPlanInput = { title: 'Estudar Drizzle', description: null, category: 'estudo' };

function textBlock(text: string): { type: 'text'; text: string; citations: null } {
  return { type: 'text', text, citations: null };
}

describe('buildProposalParams', () => {
  it('pede ao Sonnet 5.5 o formato da proposta, com esforço baixo e fallback de recusa', () => {
    const params = buildProposalParams(INPUT);

    expect(params.model).toBe('claude-sonnet-5-5');
    expect(params.output_config).toEqual({
      effort: 'low',
      format: { type: 'json_schema', schema: PROPOSAL_JSON_SCHEMA },
    });
    expect(params.fallbacks).toBe('default');
    expect(params.betas).toContain('server-side-fallback-2026-07-01');
    // O Sonnet 5.5 recusa `thinking: disabled` e amostragem fora do padrão.
    expect(params).not.toHaveProperty('thinking');
    expect(params).not.toHaveProperty('temperature');
  });

  it('manda à IA só título, categoria e descrição', () => {
    // Mesmo que o chamador passe a atividade inteira, prazo e cliente não vão junto (P8, A13).
    const activity = { ...INPUT, clientLabel: 'Acme', deadline: '2026-12-31' };

    expect(buildProposalParams(activity).messages).toEqual([
      {
        role: 'user',
        content: '<atividade>\nTítulo: Estudar Drizzle\nCategoria: Estudo\nDescrição: (sem descrição)\n</atividade>',
      },
    ]);
    expect(buildProposalParams({ ...INPUT, description: 'Ler os guias' }).messages[0]?.content).toContain(
      'Descrição: Ler os guias\n</atividade>',
    );
  });

  it('proíbe a IA de montar o cronograma (regra de ouro)', () => {
    expect(SYSTEM_PROMPT).toContain('Você NÃO monta cronograma');
    expect(buildProposalParams(INPUT).system).toBe(SYSTEM_PROMPT);
  });
});

describe('toModelReply', () => {
  it('separa recusa e corte, e junta só os blocos de texto', () => {
    const thinking = { type: 'thinking' as const, thinking: '', signature: 's' };

    expect(toModelReply({ stop_reason: 'refusal', content: [] })).toEqual({ kind: 'refused' });
    expect(toModelReply({ stop_reason: 'max_tokens', content: [textBlock('{"steps":')] })).toEqual({
      kind: 'truncated',
    });
    expect(toModelReply({ stop_reason: 'end_turn', content: [thinking, textBlock('{"a"'), textBlock(':1}')] })).toEqual({
      kind: 'text',
      text: '{"a":1}',
    });
  });
});

describe('describeAiError', () => {
  it('devolve só o tipo ou o status, nunca a mensagem do erro', () => {
    const rateLimit = Anthropic.APIError.generate(
      429,
      { error: { message: 'texto da atividade' } },
      undefined,
      new Headers(),
    );

    expect(describeAiError(rateLimit)).toBe('HTTP 429');
    expect(describeAiError(new Anthropic.APIConnectionTimeoutError())).toBe('tempo esgotado');
    expect(describeAiError(new Anthropic.APIConnectionError({ message: 'texto da atividade' }))).toBe('sem conexão');
    expect(describeAiError(new Error('texto da atividade'))).toBe('erro inesperado');
  });
});
