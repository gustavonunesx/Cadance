import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ActivityList } from '@/app/atividades/activity-list';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

// O Vitest do projeto compila JSX no modo clássico (`React.createElement`) e as telas não importam `React`.
vi.stubGlobal('React', React);

const proposed = { approvedAt: null };

function render(activities: ActivityWithSteps[]): string {
  return renderToStaticMarkup(React.createElement(ActivityList, { activities }));
}

/** O texto que a pessoa lê: sem as marcas, com os espaços colapsados. */
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
}

/** Os títulos dos grupos, na ordem da tela. */
function headingsOf(html: string): string[] {
  return [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => match[1]);
}

describe('lista de atividades da tela Atividades', () => {
  it('mostra os grupos na ordem Ativas, Pausadas, Concluídas, cada um com a sua contagem', () => {
    const html = render([
      activityWithSteps({ id: 'c1', status: 'concluido' }),
      activityWithSteps({ id: 'a1', status: 'ativo' }),
      activityWithSteps({ id: 'p1', status: 'pausado' }),
      activityWithSteps({ id: 'a2', status: 'ativo' }),
    ]);

    expect(headingsOf(html)).toEqual(['Ativas · 2', 'Pausadas · 1', 'Concluídas · 1']);
  });

  it('oculta o grupo que não tem atividade', () => {
    const html = render([activityWithSteps({ id: 'a1' }), activityWithSteps({ id: 'c1', status: 'concluido' })]);

    expect(headingsOf(html)).toEqual(['Ativas · 1', 'Concluídas · 1']);
  });

  it('cada atividade é um link para a sua tela', () => {
    expect(render([activityWithSteps({ id: 'abc' })])).toContain('href="/atividades/abc"');
  });

  it('a linha de baixo traz a categoria e o prazo, ou "Sem prazo"', () => {
    const text = textOf(
      render([
        activityWithSteps({ id: 'a', category: 'academico', deadline: '2026-12-20' }),
        activityWithSteps({ id: 'b', category: 'estudo', deadline: null }),
      ]),
    );

    expect(text).toContain('Acadêmico · Prazo 20/12');
    expect(text).toContain('Estudo · Sem prazo');
  });

  it('mostra o progresso quando há etapas aprovadas: etapas feitas, tempo registrado e tempo estimado', () => {
    const steps = [
      stepRecord({ id: 'a', status: 'concluida', estimatedMinutes: 60, actualMinutes: 50 }),
      stepRecord({ id: 'b', estimatedMinutes: 30, actualMinutes: 10 }),
    ];

    expect(textOf(render([activityWithSteps({ steps })]))).toContain('1 de 2 etapas · 1h de 1h30');
  });

  it('com uma só etapa aprovada, "etapa" fica no singular e o tempo zero vira "0 min"', () => {
    const steps = [stepRecord({ estimatedMinutes: 60, actualMinutes: 0 })];

    expect(textOf(render([activityWithSteps({ steps })]))).toContain('0 de 1 etapa · 0 min de 1h');
  });

  it('atividade concluída não repete o progresso: o selo "Concluída" já diz tudo', () => {
    const steps = [stepRecord({ id: 'a', status: 'concluida', estimatedMinutes: 60, actualMinutes: 50 })];

    const html = render([activityWithSteps({ status: 'concluido', steps })]);

    expect(textOf(html)).not.toContain('1 de 1 etapa');
    expect(html).toContain('>Concluída<');
  });

  it('sem etapa aprovada não há progresso a mostrar', () => {
    const steps = [stepRecord({ ...proposed })];

    expect(textOf(render([activityWithSteps({ steps })]))).not.toMatch(/\d+ de \d+ etapas?/);
  });

  it.each([
    [1, '1 etapa aguardando aprovação'],
    [3, '3 etapas aguardando aprovação'],
  ])('etapas propostas e ainda sem aprovação viram um selo de aviso (%i)', (count, copy) => {
    const steps = Array.from({ length: count }, (_item, index) => stepRecord({ ...proposed, id: `etapa-${index}` }));

    expect(textOf(render([activityWithSteps({ steps })]))).toContain(copy);
  });

  it('sem etapa aguardando aprovação não há selo: a aprovada e a fora do plano por ter tempo registrado não contam', () => {
    const steps = [stepRecord({ id: 'a' }), stepRecord({ ...proposed, id: 'b', actualMinutes: 20 })];

    expect(textOf(render([activityWithSteps({ steps })]))).not.toContain('aguardando aprovação');
  });

  it('Pausada e Concluída viram selo no item; a atividade ativa não leva selo de situação', () => {
    const html = render([
      activityWithSteps({ id: 'a', status: 'ativo' }),
      activityWithSteps({ id: 'p', status: 'pausado' }),
      activityWithSteps({ id: 'c', status: 'concluido' }),
    ]);

    expect(html.match(/>Pausada</g)).toHaveLength(1);
    expect(html.match(/>Concluída</g)).toHaveLength(1);
    expect(html).not.toContain('>Ativa<');
  });
});
