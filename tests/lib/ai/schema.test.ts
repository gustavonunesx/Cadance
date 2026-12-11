import { describe, expect, it } from 'vitest';
import { parseProposal } from '@/lib/ai/schema';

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
    };

    for (const [label, text] of Object.entries(invalid)) expect(parseProposal(text), label).toBeNull();
    expect(parseProposal(reply({ steps: steps(20) }))?.steps).toHaveLength(20);
  });

  it('trata justificativa em branco como ausente e ignora chaves extras', () => {
    const text = reply({ steps: [{ ...STEP, date: '2026-12-11' }], justification: '   ', schedule: [] });

    expect(parseProposal(text)).toEqual({ justification: null, steps: [PARSED_STEP] });
  });
});
