import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanReview } from '@/app/atividades/[id]/plan-review';
import NotFoundPage from '@/app/not-found';
import type { ActivityWithSteps, StepRecord } from '@/lib/activities/types';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

// A tela é desenhada de verdade (HTML estático); só as Server Actions são trocadas.
vi.mock('@/app/atividades/actions', () => ({ savePlan: vi.fn(), changeActivityStatus: vi.fn(), concludeStep: vi.fn() }));
// O Vitest do projeto compila JSX no modo clássico (`React.createElement`) e as telas não importam `React`.
vi.stubGlobal('React', React);

function render(steps: StepRecord[], activity: Partial<ActivityWithSteps> = {}): string {
  return renderToStaticMarkup(
    React.createElement(PlanReview, { activity: activityWithSteps({ ...activity, steps }) }),
  );
}

describe('tela de revisão do plano', () => {
  it('nada envia o formulário: "Aprovar plano" é um botão comum (Enter não aprova o plano)', () => {
    const html = render([stepRecord()]);

    expect(html.match(/<button[^>]*>Aprovar plano<\/button>/)?.[0]).toContain('type="button"');
    expect(html).not.toContain('type="submit"');
  });

  it('mostra a situação de cada etapa gravada', () => {
    const html = render([
      stepRecord({ id: 'a', status: 'concluida' }),
      stepRecord({ id: 'b', status: 'em_andamento' }),
      stepRecord({ id: 'c', approvedAt: null }),
    ]);

    expect(html).toContain('>Concluída<');
    expect(html).toContain('>Em andamento<');
    expect(html).toContain('>Pendente<');
  });

  it.each([
    ['aprovada pendente', {}, true],
    ['aprovada em andamento', { status: 'em_andamento' as const }, true],
    ['concluída', { status: 'concluida' as const }, false],
    ['não aprovada', { approvedAt: null }, false],
  ])('"Concluir etapa" (%s)', (_case, overrides, offered) => {
    expect(render([stepRecord(overrides)]).includes('>Concluir etapa<')).toBe(offered);
  });
});

// COPY PROVISÓRIA (P16): os textos ficam fixados aqui até o dono confirmar.
const NO_PROPOSAL = 'A IA não conseguiu propor etapas agora.';
const NO_ESTIMATE_HINT = 'Etapa sem estimativa: informe os minutos para poder aprová-la.';
const unestimated = { estimatedMinutes: null, approvedAt: null };

describe('aviso de que a IA não propôs etapas', () => {
  it('aparece na proposta manual: sem justificativa, nenhuma etapa estimada e o plano nunca salvo', () => {
    const html = render([stepRecord({ id: 'a', ...unestimated }), stepRecord({ id: 'b', ...unestimated })]);

    expect(html).toContain(NO_PROPOSAL);
    expect(html).not.toContain('Por que esta proposta');
  });

  // A IA propôs etapas e deixou a justificativa em branco: `parseProposal` grava `null`, mas isso não é falha.
  it.each([
    ['todas estimadas', [stepRecord({ id: 'a' }), stepRecord({ id: 'b' })]],
    ['só uma estimada', [stepRecord({ id: 'a' }), stepRecord({ id: 'b', ...unestimated })]],
  ])('não aparece quando a IA propôs etapas com a justificativa em branco (%s)', (_case, steps) => {
    expect(render(steps)).not.toContain(NO_PROPOSAL);
  });

  it('não aparece depois que o dono salvou o plano, mesmo que ainda haja etapa sem estimativa', () => {
    const html = render([stepRecord({ id: 'a', ...unestimated })], { planSavedAt: new Date('2026-12-02T12:00:00Z') });

    expect(html).not.toContain(NO_PROPOSAL);
  });

  it('com justificativa da IA, mostra a justificativa e não o aviso, mesmo sem estimativa', () => {
    const html = render([stepRecord({ id: 'a', ...unestimated })], { aiJustification: 'Leitura antes da prática.' });

    expect(html).not.toContain(NO_PROPOSAL);
    expect(html).toContain('Por que esta proposta');
    expect(html).toContain('Leitura antes da prática.');
  });
});

describe('etapa sem minutos', () => {
  /** O texto que o campo "Minutos" da etapa `stepId` aponta por `aria-describedby`, ou `null` se não aponta nenhum. */
  function hintOf(html: string, stepId: string): string | null {
    const hintId = `step-estimate-hint-${stepId}`;
    if (!html.includes(`aria-describedby="${hintId}"`)) return null;
    return html.match(new RegExp(`<p id="${hintId}"[^>]*>([^<]*)</p>`))?.[1] ?? null;
  }

  it('só ela diz que está sem estimativa, num texto ligado ao campo', () => {
    const html = render([stepRecord({ id: 'a' }), stepRecord({ id: 'b', ...unestimated })]);

    expect(hintOf(html, 'b')).toBe(NO_ESTIMATE_HINT);
    expect(hintOf(html, 'a')).toBeNull();
    expect(html.split(NO_ESTIMATE_HINT)).toHaveLength(2); // uma ocorrência só
  });
});

describe('página não encontrada', () => {
  it('fala português e leva ao Hoje', () => {
    const html = renderToStaticMarkup(React.createElement(NotFoundPage));

    expect(html).toContain('Página não encontrada');
    expect(html).toContain('href="/hoje"');
  });
});
