import { describe, expect, it } from 'vitest';
import { activityPlanSchema } from '@/lib/activities/schema';
import { parseProposal, PROPOSAL_JSON_SCHEMA } from '@/lib/ai/schema';

const STEP = { title: 'Ler a documentação', estimated_minutes: 60, difficulty: 'leve', confidence: 'alta' };
const PARSED_STEP = { title: 'Ler a documentação', estimatedMinutes: 60, difficulty: 'leve', confidence: 'alta' };

/** Resposta da IA como ela chega: texto JSON. */
function reply(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ steps: [STEP], justification: 'Divisão em etapas.', ...overrides });
}

describe('parseProposal', () => {
  it('lê uma resposta válida, aceita 1 e 480 minutos e apara a justificativa', () => {
    const text = reply({
      steps: [
        { title: '  Ler a documentação  ', estimated_minutes: 1, difficulty: 'leve', confidence: 'alta' },
        { title: 'Montar o exemplo', estimated_minutes: 480, difficulty: 'pesada', confidence: 'baixa' },
      ],
      justification: '  Primeiro ler, depois praticar.  ',
    });

    expect(parseProposal(text)).toEqual({
      justification: 'Primeiro ler, depois praticar.',
      steps: [
        { title: 'Ler a documentação', estimatedMinutes: 1, difficulty: 'leve', confidence: 'alta' },
        { title: 'Montar o exemplo', estimatedMinutes: 480, difficulty: 'pesada', confidence: 'baixa' },
      ],
    });
  });

  it('deixa sem estimativa só a etapa com minutos fora de 1..480, de outro tipo ou ausentes', () => {
    // `undefined` some no JSON.stringify: é o caso da chave ausente.
    for (const minutes of [0, 481, 12.5, null, '30', undefined]) {
      const text = reply({ steps: [{ ...STEP, estimated_minutes: minutes }, STEP] });

      expect(parseProposal(text)?.steps, `estimated_minutes = ${JSON.stringify(minutes) ?? 'ausente'}`).toEqual([
        { ...PARSED_STEP, estimatedMinutes: null },
        PARSED_STEP,
      ]);
    }
  });

  it('devolve null quando o texto não é JSON ou veio cortado', () => {
    for (const text of ['', 'Claro! Aqui estão as etapas:', reply().slice(0, -10)]) {
      expect(parseProposal(text), text).toBeNull();
    }
  });

  it('devolve null para uma resposta fora do formato', () => {
    const steps = (count: number): (typeof STEP)[] => Array.from({ length: count }, () => STEP);
    const invalid: Record<string, string> = {
      'nenhuma etapa': reply({ steps: [] }),
      '21 etapas': reply({ steps: steps(21) }),
      'título em branco': reply({ steps: [{ ...STEP, title: '  ' }] }),
      'dificuldade desconhecida': reply({ steps: [{ ...STEP, difficulty: 'dificil' }] }),
      'confiança desconhecida': reply({ steps: [{ ...STEP, confidence: 'certeza' }] }),
      'sem justificativa': reply({ justification: undefined }),
      // O Postgres recusa U+0000 em texto (22021): gravar essa proposta derrubaria o cadastro.
      'U+0000 no título': reply({ steps: [STEP, { ...STEP, title: 'Ler\u0000 os guias' }] }),
      'U+0000 na justificativa': reply({ justification: 'Divisão\u0000 em etapas.' }),
    };

    for (const [label, text] of Object.entries(invalid)) expect(parseProposal(text), label).toBeNull();
    expect(parseProposal(reply({ steps: steps(20) }))?.steps).toHaveLength(20);
  });

  it('corta o título de etapa no limite da revisão (200 caracteres), sem partir um emoji', () => {
    const long = ['b'.repeat(250), `${'a'.repeat(199)}😀😀`, `${'c'.repeat(199)} depois do limite`];

    const proposal = parseProposal(reply({ steps: long.map((title) => ({ ...STEP, title })) }));
    const titles = proposal?.steps.map((step) => step.title) ?? [];

    expect(titles).toEqual(['b'.repeat(200), `${'a'.repeat(199)}😀`, 'c'.repeat(199)]);
    // É o mesmo limite que o `activityPlanSchema` cobra: sem o corte, a revisão não salvaria.
    const steps = titles.map((title) => ({ id: null, title, estimatedMinutes: 60, approved: true }));
    expect(activityPlanSchema.safeParse({ priority: 'media', deadline: null, loadedStepIds: [], steps }).error).toBe(
      undefined,
    );
  });

  it('trata justificativa em branco como ausente e ignora chaves extras', () => {
    const text = reply({ steps: [{ ...STEP, date: '2026-12-11' }], justification: '   ', schedule: [] });

    expect(parseProposal(text)).toEqual({ justification: null, steps: [PARSED_STEP] });
  });
});

/** O que o modo `strict: true` da OpenAI recusa: a API responde HTTP 400 `invalid_json_schema`. */
const UNSUPPORTED_KEYWORDS = ['allOf', 'not', 'if', 'then', 'else', 'dependentRequired', 'dependentSchemas'];
/** A API aceita, mas ficam fora por decisão do projeto: a faixa é checada em `parseProposal`, etapa por etapa (A3). */
const AVOIDED_KEYWORDS = ['minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'maxItems', 'pattern', 'format'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Cada desvio do subconjunto estrito, com o caminho do trecho (ex.: `$.properties.steps.items`). */
function strictViolations(schema: unknown, path = '$'): string[] {
  if (Array.isArray(schema)) return schema.flatMap((item, index) => strictViolations(item, `${path}[${index}]`));
  if (!isRecord(schema)) return [];

  const problems = [...UNSUPPORTED_KEYWORDS, ...AVOIDED_KEYWORDS]
    .filter((keyword) => keyword in schema)
    .map((keyword) => `${path}: "${keyword}" fora do subconjunto`);
  if (schema.type === 'object') {
    const names = isRecord(schema.properties) ? Object.keys(schema.properties) : [];
    const required = Array.isArray(schema.required) ? schema.required : [];
    if (schema.additionalProperties !== false) problems.push(`${path}: falta additionalProperties: false`);
    if ([...required].sort().join() !== [...names].sort().join()) {
      problems.push(`${path}: required difere de properties`);
    }
  }
  for (const [key, value] of Object.entries(schema)) {
    // `properties` é um mapa nome → schema: o nome de um campo (ex.: `format`) não é palavra-chave.
    if (key === 'properties' && isRecord(value)) {
      for (const [name, child] of Object.entries(value)) {
        problems.push(...strictViolations(child, `${path}.properties.${name}`));
      }
    } else {
      problems.push(...strictViolations(value, `${path}.${key}`));
    }
  }
  return problems;
}

function isList(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

/**
 * Uma resposta válida montada só com o que o schema declara: os nomes dos campos vêm do próprio schema, em qualquer
 * profundidade, e os valores, do tipo (texto com o caminho do campo, 30 para inteiro, o último valor de um `enum`).
 */
function sampleFrom(schema: unknown, path: string): unknown {
  if (!isRecord(schema)) throw new Error(`${path}: trecho do schema inesperado`);
  // Campo opcional é `anyOf` com `null`: preenche com o ramo que não é nulo.
  if (isList(schema.anyOf)) {
    return sampleFrom(schema.anyOf.find((branch) => isRecord(branch) && branch.type !== 'null'), path);
  }
  if (isList(schema.enum)) return schema.enum.at(-1);
  switch (schema.type) {
    case 'object': {
      const properties: Record<string, unknown> = isRecord(schema.properties) ? schema.properties : {};
      return Object.fromEntries(
        Object.entries(properties).map(([name, child]) => [name, sampleFrom(child, `${path}.${name}`)]),
      );
    }
    case 'array':
      return [sampleFrom(schema.items, `${path}[0]`)];
    case 'string':
      return `texto de ${path}`;
    case 'integer':
      return 30;
    default:
      throw new Error(`${path}: tipo sem exemplo`);
  }
}

describe('PROPOSAL_JSON_SCHEMA', () => {
  // Fora do subconjunto, a OpenAI recusa o pedido inteiro e o app só mostraria "erro da API": esta é a guarda.
  it('fica dentro do subconjunto do modo estrito, sem palavras-chave de faixa', () => {
    expect(strictViolations(PROPOSAL_JSON_SCHEMA)).toEqual([]);
  });

  it('tem um objeto na raiz, e não um anyOf', () => {
    expect(PROPOSAL_JSON_SCHEMA.type).toBe('object');
    expect(PROPOSAL_JSON_SCHEMA).not.toHaveProperty('anyOf');
  });

  // Nada ligava os nomes que o schema manda a IA preencher aos que `parseProposal` lê: renomear só um lado deixava tudo
  // verde e, em produção, zerava toda estimativa sem erro (o Zod lê `estimated_minutes` como `z.unknown().optional()`).
  it('manda a IA preencher exatamente os campos que `parseProposal` lê', () => {
    const text = JSON.stringify(sampleFrom(PROPOSAL_JSON_SCHEMA, '$'));

    expect(parseProposal(text), text).toEqual({
      justification: 'texto de $.justification',
      steps: [
        { title: 'texto de $.steps[0].title', estimatedMinutes: 30, difficulty: 'pesada', confidence: 'baixa' },
      ],
    });
  });

  it('o verificador acusa o desvio em qualquer profundidade e não confunde nome de campo com palavra-chave', () => {
    const outside = {
      type: 'object',
      properties: {
        steps: {
          type: 'array',
          maxItems: 20,
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              minutes: { anyOf: [{ type: 'integer', minimum: 1 }, { type: 'null' }] },
            },
            required: ['title'],
          },
        },
        format: { type: 'string' },
      },
      required: ['steps', 'format'],
      additionalProperties: false,
    };

    expect(strictViolations(outside).sort()).toEqual(
      [
        '$.properties.steps: "maxItems" fora do subconjunto',
        '$.properties.steps.items: falta additionalProperties: false',
        '$.properties.steps.items: required difere de properties',
        '$.properties.steps.items.properties.minutes.anyOf[0]: "minimum" fora do subconjunto',
      ].sort(),
    );
  });
});
