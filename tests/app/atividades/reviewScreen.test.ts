import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanReview } from '@/app/atividades/[id]/plan-review';
import NotFoundPage from '@/app/not-found';
import { ACTIVITY_STATUSES } from '@/lib/activities/constants';
import type { ActivityWithSteps, StepRecord } from '@/lib/activities/types';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

// A tela é desenhada de verdade (HTML estático); só as Server Actions são trocadas.
vi.mock('@/app/atividades/actions', () => ({
  savePlan: vi.fn(),
  changeActivityStatus: vi.fn(),
  concludeStep: vi.fn(),
  removeActivity: vi.fn(),
}));
// O Vitest do projeto compila JSX no modo clássico (`React.createElement`) e as telas não importam `React`.
vi.stubGlobal('React', React);

/** Plano já salvo: só então as etapas mostram a situação (Pendente, Em andamento, Concluída). */
const SAVED_AT = new Date('2026-12-02T12:00:00Z');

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
    // O formulário agora leva também o cabeçalho, as etapas e a situação: nenhum botão pode ficar sem `type="button"`
    // (um `<button>` sem tipo envia o formulário), e há um só "Aprovar plano".
    expect(html.match(/<button(?![^>]*type="button")/g)).toBeNull();
    expect(html.split('>Aprovar plano<')).toHaveLength(2);
  });

  it('mostra a situação de cada etapa gravada', () => {
    const html = render(
      [
        stepRecord({ id: 'a', status: 'concluida' }),
        stepRecord({ id: 'b', status: 'em_andamento' }),
        stepRecord({ id: 'c', approvedAt: null }),
      ],
      { planSavedAt: SAVED_AT },
    );

    expect(html).toContain('>Concluída<');
    expect(html).toContain('>Em andamento<');
    expect(html).toContain('>Pendente<');
  });

  it('numa proposta nunca salva as etapas não repetem "Pendente": toda etapa está pendente', () => {
    expect(render([stepRecord({ id: 'a' }), stepRecord({ id: 'b' })])).not.toContain('>Pendente<');
  });

  it.each([
    ['aprovada pendente', {}, true],
    ['aprovada em andamento', { status: 'em_andamento' as const }, true],
    ['concluída', { status: 'concluida' as const }, false],
    ['não aprovada', { approvedAt: null }, false],
  ])('"Concluir etapa" (%s)', (_case, overrides, offered) => {
    expect(render([stepRecord(overrides)], { planSavedAt: SAVED_AT }).includes('>Concluir etapa<')).toBe(offered);
  });
});

describe('"Excluir atividade" na situação', () => {
  it.each(ACTIVITY_STATUSES)('com a atividade %s, o botão está lá e a confirmação só abre no clique', (status) => {
    const html = render([stepRecord()], { status });

    expect(html).toContain('>Excluir atividade<');
    expect(html).not.toContain('tem certeza?');
  });
});

// Copy aprovada pelo dono: os textos ficam fixados aqui, e mudá-los é decisão dele.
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

describe('equivalente em horas ao lado dos minutos', () => {
  it.each([
    [59, false],
    [60, true],
    [90, true],
  ])('com %i minutos o "= 1h30" aparece: %s', (estimatedMinutes, isShown) => {
    expect(render([stepRecord({ estimatedMinutes })]).includes('>=<')).toBe(isShown);
  });

  it('escreve a duração no formato da tela', () => {
    expect(render([stepRecord({ estimatedMinutes: 90 })])).toMatch(/>=<\/span><span[^>]*>1h30<\/span>/);
  });
});

describe('aviso de proposta da IA', () => {
  it('numa proposta nunca salva, diz quantas etapas a IA propôs e que nada entra sem aprovação', () => {
    const html = render([stepRecord({ id: 'a' }), stepRecord({ id: 'b', ...unestimated })]);

    expect(html).toContain('A IA propôs <strong>2 etapas</strong>. Nada entra no cronograma até você aprovar.');
  });

  it('fica no singular com uma etapa só', () => {
    expect(render([stepRecord({ id: 'a' })])).toContain('A IA propôs <strong>1 etapa</strong>.');
  });

  it.each([
    ['na proposta manual, em que a IA não propôs nada', [stepRecord({ id: 'a', ...unestimated })], {}],
    ['depois que o dono salvou o plano', [stepRecord({ id: 'a' })], { planSavedAt: SAVED_AT }],
  ])('não aparece %s', (_case, steps, activity) => {
    expect(render(steps, activity)).not.toContain('A IA propôs');
  });
});

describe('cartão de progresso', () => {
  it('com o plano salvo, mostra as etapas feitas, o tempo registrado e o prazo', () => {
    const html = render(
      [stepRecord({ id: 'a', status: 'concluida', actualMinutes: 45 }), stepRecord({ id: 'b' })],
      { planSavedAt: SAVED_AT, deadline: '2026-12-20' },
    );

    expect(html).toContain('>Progresso<');
    expect(html).toContain('>Prazo 20/12<');
    expect(html).toMatch(/1 de 2 etapas · <span[^>]*>45 min<\/span> de <span[^>]*>2h<\/span>/);
  });

  it('sem prazo não tem a etiqueta de prazo, e com uma etapa só fala no singular', () => {
    const html = render([stepRecord({ id: 'a' })], { planSavedAt: SAVED_AT });

    expect(html).toContain('0 de 1 etapa · ');
    expect(html).not.toMatch(/Prazo \d/);
  });

  it.each([
    ['o plano nunca foi salvo', [stepRecord({ id: 'a' })], {}],
    ['nenhuma etapa está aprovada', [stepRecord({ id: 'a', approvedAt: null })], { planSavedAt: SAVED_AT }],
  ])('não aparece quando %s', (_case, steps, activity) => {
    expect(render(steps, activity)).not.toContain('>Progresso<');
  });
});

describe('tempo registrado numa etapa gravada', () => {
  const inProgress = { status: 'em_andamento' as const };
  const saved = { planSavedAt: SAVED_AT };

  it('mostra o feito e o estimado, sem aviso enquanto está dentro da estimativa', () => {
    const html = render([stepRecord({ ...inProgress, actualMinutes: 30 })], saved);

    expect(html).toMatch(/feito <span[^>]*>30 min<\/span> de <span[^>]*>1h<\/span>/);
    expect(html).not.toContain('passou do estimado');
  });

  it('avisa que passou do estimado quando a etapa ainda não terminou e já gastou mais que a estimativa', () => {
    expect(render([stepRecord({ ...inProgress, actualMinutes: 90 })], saved)).toContain(' · passou do estimado');
  });

  it('etapa concluída com mais tempo que o estimado não avisa', () => {
    const html = render([stepRecord({ status: 'concluida', actualMinutes: 90 })], saved);

    expect(html).toContain('feito ');
    expect(html).not.toContain('passou do estimado');
  });

  it('sem estimativa, diz só o que foi feito', () => {
    const html = render([stepRecord({ ...inProgress, ...unestimated, actualMinutes: 30 })], saved);

    expect(html).toMatch(/feito <span[^>]*>30 min<\/span><\/p>/);
  });
});

describe('resumo ao lado de "Aprovar plano"', () => {
  it('sem nenhuma etapa que entre no cronograma, diz que ainda não há aprovada', () => {
    expect(render([stepRecord({ id: 'a', ...unestimated })])).toContain('Nenhuma etapa aprovada ainda');
  });

  it('conta as etapas do rascunho que entram e soma o tempo delas', () => {
    const html = render([
      stepRecord({ id: 'a' }),
      stepRecord({ id: 'b', estimatedMinutes: 30 }),
      stepRecord({ id: 'c', ...unestimated }),
    ]);

    expect(html).toMatch(/2 de 3 etapas aprovadas · <span[^>]*>1h30<\/span> entram no cronograma/);
  });

  it('fica no singular com uma etapa só', () => {
    expect(render([stepRecord()])).toMatch(/1 de 1 etapa aprovada · <span[^>]*>1h<\/span> entram no cronograma/);
  });
});

describe('cabeçalho da atividade', () => {
  it('na categoria cliente, diz a categoria e o nome do cliente (sem repetir "Cliente")', () => {
    const html = render([stepRecord()], { category: 'cliente', clientLabel: 'Clínica Aurora' });

    expect(html).toContain('Cliente · Clínica Aurora');
    expect(html).not.toContain('Cliente: ');
  });
});

describe('página não encontrada', () => {
  it('fala português e leva ao Hoje', () => {
    const html = renderToStaticMarkup(React.createElement(NotFoundPage));

    expect(html).toContain('Página não encontrada');
    expect(html).toContain('href="/hoje"');
  });
});
