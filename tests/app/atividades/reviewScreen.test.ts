import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanReview } from '@/app/atividades/[id]/plan-review';
import NotFoundPage from '@/app/not-found';
import type { StepRecord } from '@/lib/activities/types';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

// A tela é desenhada de verdade (HTML estático); só as Server Actions são trocadas.
vi.mock('@/app/atividades/actions', () => ({ savePlan: vi.fn(), changeActivityStatus: vi.fn(), concludeStep: vi.fn() }));
// O Vitest do projeto compila JSX no modo clássico (`React.createElement`) e as telas não importam `React`.
vi.stubGlobal('React', React);

function render(steps: StepRecord[]): string {
  return renderToStaticMarkup(React.createElement(PlanReview, { activity: activityWithSteps({ steps }) }));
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

describe('página não encontrada', () => {
  it('fala português e leva ao Hoje', () => {
    const html = renderToStaticMarkup(React.createElement(NotFoundPage));

    expect(html).toContain('Página não encontrada');
    expect(html).toContain('href="/hoje"');
  });
});
