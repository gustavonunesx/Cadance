import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { copyText, describeAlert } from '@/app/hoje/alert-copy';
import { AlertsPanel } from '@/app/hoje/alerts-panel';
import type { RiskAlert } from '@/lib/planning';

// O Vitest do projeto compila JSX no modo clássico (`React.createElement`) e as telas não importam `React`.
vi.stubGlobal('React', React);

const ACTIVITY = { activityId: 'atividade-1', activityTitle: 'Projeto X' };

/** Um alerta de cada tipo, na ordem em que `checkForRisks` os entrega: a inviabilidade vem sempre primeiro. */
const ALERTS: RiskAlert[] = [
  {
    kind: 'inviavel',
    ...ACTIVITY,
    deficitMinutes: 112,
    stretchDeadlineTo: '2026-12-09',
    addMinutesPerDay: 112,
    cutScopeMinutes: 112,
  },
  { kind: 'passou_do_estimado', ...ACTIVITY, stepTitle: 'Ler capítulo 2', estimatedMinutes: 90, actualMinutes: 100 },
  { kind: 'divergencia', ...ACTIVITY, stepTitle: 'Ler capítulo 2', plannedMinutes: 60, actualMinutes: 100 },
  { kind: 'aguardando_aprovacao', pendingSteps: 2 },
  { kind: 'sem_estimativa', stepIds: ['etapa-1'] },
];

function render(alerts: readonly RiskAlert[]): string {
  return renderToStaticMarkup(React.createElement(AlertsPanel, { alerts }));
}

/**
 * O texto como o React o escreve no HTML: `&`, `<`, `>`, `"` e `'` viram entidades. Sem isto, uma cópia com aspas,
 * apóstrofo ou `&` quebraria a comparação sem que houvesse bug. O `&` vem primeiro para não escapar as entidades.
 */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;');
}

/**
 * O que a pessoa lê num pedaço do HTML: sem as marcas, e sem trocá-las por espaço. As durações são `<span>`s em mono
 * coladas ao resto da frase, então a frase inteira só reaparece contínua depois de tirar as marcas.
 */
function visibleText(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

/** O texto que o alerta deve mostrar, já escapado como o React o escreve. */
function expectedText(alert: RiskAlert): { title: string; body: string } {
  const { title, body } = describeAlert(alert);
  return { title: escapeHtml(title), body: escapeHtml(copyText(body)) };
}

describe('painel de alertas do Hoje', () => {
  it('mostra todos os alertas, um role="alert" para cada, na ordem recebida e com a inviabilidade primeiro', () => {
    const html = render(ALERTS);

    // O que vem antes do primeiro `role="alert"` é o contêiner; cada pedaço seguinte é um alerta.
    const shown = html.split('role="alert"').slice(1);
    expect(shown).toHaveLength(ALERTS.length);
    ALERTS.forEach((alert, index) => {
      const { title, body } = expectedText(alert);
      const text = visibleText(shown[index]);
      expect(text).toContain(title);
      expect(text).toContain(body);
    });
    expect(shown[0]).toContain('não fecha no prazo');
  });

  it('acha o texto mesmo com & < > " e \' nos títulos: o React os escreve como entidades', () => {
    const tricky = `Tom & "Jerry" <b> d'água`;
    const alerts: RiskAlert[] = [
      {
        kind: 'inviavel',
        ...ACTIVITY,
        activityTitle: tricky,
        deficitMinutes: 60,
        stretchDeadlineTo: null,
        addMinutesPerDay: 30,
        cutScopeMinutes: 60,
      },
      { kind: 'passou_do_estimado', ...ACTIVITY, stepTitle: tricky, estimatedMinutes: 90, actualMinutes: 100 },
    ];

    const shown = render(alerts).split('role="alert"').slice(1);

    alerts.forEach((alert, index) => {
      const { title, body } = expectedText(alert);
      const text = visibleText(shown[index]);
      expect(text).toContain(title);
      expect(text).toContain(body);
    });
    // Escapado de verdade: a marca solta do título não pode ter virado HTML.
    expect(shown[0]).not.toContain('<b>');
  });

  it('só a inviabilidade mostra o rótulo, as saídas e o convite para abrir a atividade', () => {
    const critical = render([ALERTS[0]]);
    const others = render(ALERTS.slice(1));

    expect(critical).toContain('Prazo em risco');
    expect(critical).toContain('Abrir atividade');
    expect(critical.match(/<li/g)).toHaveLength(3); // estender o prazo, somar por dia, cortar do escopo
    expect(visibleText(critical)).toContain('Estender o prazo até 09/12');
    expect(others).not.toContain('Prazo em risco');
    expect(others).not.toContain('Abrir atividade');
    expect(others).not.toContain('<li');
  });

  it('não tem botão de fechar: alerta do plano não se dispensa', () => {
    expect(render(ALERTS)).not.toContain('<button');
  });

  it('segue a ordem recebida, sem reordenar por tipo', () => {
    const [infeasible, , , pending] = ALERTS;

    const shown = render([pending, infeasible]).split('role="alert"').slice(1);

    expect(visibleText(shown[0])).toContain(expectedText(pending).body);
    expect(visibleText(shown[1])).toContain(expectedText(infeasible).title);
  });

  it('sem alertas, não desenha nada', () => {
    expect(render([])).toBe('');
  });
});
