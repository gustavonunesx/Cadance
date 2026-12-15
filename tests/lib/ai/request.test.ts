import OpenAI from 'openai';
import { describe, expect, it, vi, type Mock } from 'vitest';
import type { ActivityPlanInput } from '@/lib/ai/proposeActivityPlan';
import { buildProposalParams, describeAiError, requestProposal, SYSTEM_PROMPT, toModelReply } from '@/lib/ai/request';
import { PROPOSAL_JSON_SCHEMA } from '@/lib/ai/schema';

const INPUT: ActivityPlanInput = { title: 'Estudar Drizzle', description: null, category: 'estudo' };

type ModelResponse = Parameters<typeof toModelReply>[0];
type OutputItem = OpenAI.Responses.ResponseOutputItem;
type ContentPart = OpenAI.Responses.ResponseOutputMessage['content'][number];

function outputText(text: string): ContentPart {
  return { type: 'output_text', text, annotations: [] };
}

function refusal(): ContentPart {
  return { type: 'refusal', refusal: 'Não posso ajudar com isso.' };
}

function message(...content: ContentPart[]): OutputItem {
  return { id: 'msg_1', type: 'message', role: 'assistant', status: 'completed', content };
}

const REASONING: OutputItem = { id: 'rs_1', type: 'reasoning', summary: [] };

/** Resposta que a API devolve quando tudo deu certo. */
function completed(...output: OutputItem[]): ModelResponse {
  return { status: 'completed', error: null, incomplete_details: null, output };
}

function incomplete(reason: NonNullable<ModelResponse['incomplete_details']>['reason']): ModelResponse {
  return {
    status: 'incomplete',
    error: null,
    incomplete_details: { reason },
    output: [message(outputText('{"steps":'))],
  };
}

describe('buildProposalParams', () => {
  it('pede ao gpt-6.2-sol a proposta em JSON estrito, com esforço baixo e sem guardar a resposta', () => {
    const params = buildProposalParams(INPUT);

    expect(params.model).toBe('gpt-6.2-sol');
    expect(params.reasoning).toEqual({ effort: 'low' });
    // O texto da atividade é do dono: sem isto a OpenAI guardaria a resposta por 30 dias.
    expect(params.store).toBe(false);
    expect(params.text).toEqual({
      format: { type: 'json_schema', name: expect.any(String), schema: PROPOSAL_JSON_SCHEMA, strict: true },
    });
    // O limite conta também os tokens de raciocínio; o guia da OpenAI manda reservar ao menos 25 000.
    expect(params.max_output_tokens).toBeGreaterThanOrEqual(25_000);
    // Modelo de raciocínio: sem amostragem. `betas` e `fallbacks` eram da Anthropic.
    for (const key of ['temperature', 'top_p', 'betas', 'fallbacks']) expect(params).not.toHaveProperty(key);
  });

  it('manda à IA só título, categoria e descrição', () => {
    // Mesmo que o chamador passe a atividade inteira, prazo e cliente não vão junto (P8, A13).
    const activity = { ...INPUT, clientLabel: 'Acme', deadline: '2026-12-31' };

    expect(buildProposalParams(activity).input).toBe(
      '<atividade>\nTítulo: Estudar Drizzle\nCategoria: Estudo\nDescrição: (sem descrição)\n</atividade>',
    );
    expect(buildProposalParams({ ...INPUT, description: 'Ler os guias' }).input).toContain(
      'Descrição: Ler os guias\n</atividade>',
    );
  });

  it('proíbe a IA de montar o cronograma (regra de ouro)', () => {
    expect(SYSTEM_PROMPT).toContain('Você NÃO monta cronograma');
    expect(buildProposalParams(INPUT).instructions).toBe(SYSTEM_PROMPT);
  });
});

describe('toModelReply', () => {
  it('devolve o texto, juntando as partes e ignorando o item de raciocínio', () => {
    expect(toModelReply(completed(message(outputText('{"a":1}'))))).toEqual({ kind: 'text', text: '{"a":1}' });

    const split = completed(REASONING, message(outputText('{"a"'), outputText(':')), message(outputText('1}')));
    expect(toModelReply(split)).toEqual({ kind: 'text', text: '{"a":1}' });
  });

  it('trata a recusa como recusa, mesmo com status completed e sem motivo de corte', () => {
    expect(toModelReply(completed(message(refusal())))).toEqual({ kind: 'refused' });
    // Qualquer parte de recusa basta: o texto que veio junto não é uma proposta confiável.
    expect(toModelReply(completed(message(outputText('{"steps":[]}'), refusal())))).toEqual({ kind: 'refused' });
  });

  it('separa a resposta cortada da barrada pelo filtro de conteúdo', () => {
    expect(toModelReply(incomplete('content_filter'))).toEqual({ kind: 'refused' });
    // Qualquer outro motivo de interrupção, como o limite de tokens, ganha a nova tentativa da resposta malformada.
    for (const reason of ['max_output_tokens', 'reasoning_deadline_exceeded'] as const) {
      expect(toModelReply(incomplete(reason)), reason).toEqual({ kind: 'truncated' });
    }
  });

  it('põe o código da falha do modelo no erro, nunca a mensagem da API', () => {
    const failed: ModelResponse = {
      status: 'failed',
      // A mensagem pode repetir o pedido (texto da pessoa): só o código vai para o log.
      error: { code: 'server_error', message: 'segredo' },
      incomplete_details: null,
      output: [],
    };

    expect(toModelReply(failed)).toEqual({ kind: 'error', detail: 'falha do modelo (server_error)' });
  });

  it('diz só "falha do modelo" quando a resposta falhada não traz o erro', () => {
    const failed: ModelResponse = { status: 'failed', error: null, incomplete_details: null, output: [] };

    expect(toModelReply(failed)).toEqual({ kind: 'error', detail: 'falha do modelo' });
  });

  it('trata como erro a resposta que não terminou nem falhou, sem ler o texto que veio junto', () => {
    for (const status of ['cancelled', 'queued', 'in_progress'] as const) {
      // Mesmo com um texto parcial: de uma resposta sem final não se tira proposta, e o log precisa do motivo.
      const response: ModelResponse = {
        status,
        error: null,
        incomplete_details: null,
        output: [message(outputText('{"steps":'))],
      };

      expect(toModelReply(response), status).toEqual({ kind: 'error', detail: `status inesperado (${status})` });
    }
  });

  it('lê a resposta sem `status` como completa', () => {
    // Fixtures omitem o campo; a API sempre o manda.
    const response: ModelResponse = { error: null, incomplete_details: null, output: [message(outputText('{"a":1}'))] };

    expect(toModelReply(response)).toEqual({ kind: 'text', text: '{"a":1}' });
  });

  it('devolve texto vazio quando a resposta completa só traz raciocínio, sem mensagem', () => {
    // Não é erro aqui: o `parseProposal` recusa o texto vazio (coberto em schema.test.ts) e a nova tentativa cuida do resto.
    expect(toModelReply(completed(REASONING))).toEqual({ kind: 'text', text: '' });
  });
});

describe('describeAiError', () => {
  it('devolve só o tipo ou o status, nunca a mensagem do erro', () => {
    const fromServer = (status: number): Error =>
      OpenAI.APIError.generate(status, { error: { message: 'texto da atividade' } }, undefined, new Headers());

    expect(describeAiError(fromServer(429))).toBe('HTTP 429');
    expect(describeAiError(fromServer(401))).toBe('HTTP 401');
    expect(describeAiError(fromServer(503))).toBe('HTTP 503');
    expect(describeAiError(new OpenAI.APIConnectionTimeoutError())).toBe('tempo esgotado');
    expect(describeAiError(new OpenAI.APIConnectionError({ message: 'texto da atividade' }))).toBe('sem conexão');
    expect(describeAiError(new Error('texto da atividade'))).toBe('erro inesperado');
  });
});

describe('requestProposal', () => {
  /** Cliente de verdade do SDK, com a rede trocada: nenhum teste chega à API. */
  function clientOver(network: Mock<typeof fetch>): OpenAI {
    return new OpenAI({ apiKey: 'sk-teste', maxRetries: 0, fetch: network });
  }

  function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  }

  it('pede à API Responses e devolve o texto da resposta', async () => {
    const network = vi.fn<typeof fetch>().mockResolvedValue(
      json({
        id: 'resp_1',
        object: 'response',
        status: 'completed',
        incomplete_details: null,
        output: [REASONING, message(outputText('{"steps":[],'), outputText('"justification":""}'))],
      }),
    );

    await expect(requestProposal(clientOver(network), INPUT)).resolves.toEqual({
      kind: 'text',
      text: '{"steps":[],"justification":""}',
    });

    expect(network).toHaveBeenCalledOnce();
    expect(String(network.mock.calls[0]?.[0])).toMatch(/\/responses$/);
  });

  it('nunca lança: erro da API ou da rede vira uma resposta de erro sem a mensagem', async () => {
    const rateLimited = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ error: { message: 'texto da atividade', type: 'rate_limit_error' } }, 429));
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed: texto da atividade'));

    await expect(requestProposal(clientOver(rateLimited), INPUT)).resolves.toEqual({
      kind: 'error',
      detail: 'HTTP 429',
    });
    await expect(requestProposal(clientOver(offline), INPUT)).resolves.toEqual({
      kind: 'error',
      detail: 'sem conexão',
    });
  });
});
