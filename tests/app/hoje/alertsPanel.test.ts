import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { describeAlert } from '@/app/hoje/alert-copy';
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

describe('painel de alertas do Hoje', () => {
  it('mostra todos os alertas, um role="alert" para cada, na ordem recebida e com a inviabilidade primeiro', () => {
    const html = render(ALERTS);

    // O que vem antes do primeiro `role="alert"` é o contêiner; cada pedaço seguinte é um alerta.
    const shown = html.split('role="alert"').slice(1);
    expect(shown).toHaveLength(ALERTS.length);
    ALERTS.forEach((alert, index) => expect(shown[index]).toContain(escapeHtml(describeAlert(alert).text)));
    expect(shown[0]).toContain('não fecha no prazo');
  });

  it('acha o texto mesmo com & < > " e \' no título: o React os escreve como entidades', () => {
    const alert: RiskAlert = {
      kind: 'passou_do_estimado',
      ...ACTIVITY,
      stepTitle: `Tom & "Jerry" <b> d'água`,
      estimatedMinutes: 90,
      actualMinutes: 100,
    };

    expect(render([alert])).toContain(escapeHtml(describeAlert(alert).text));
  });

  it('não tem botão de fechar: alerta do plano não se dispensa', () => {
    expect(render(ALERTS)).not.toContain('<button');
  });

  it('segue a ordem recebida, sem reordenar por tipo', () => {
    const [infeasible, , , pending] = ALERTS;

    const shown = render([pending, infeasible]).split('role="alert"').slice(1);

    expect(shown[0]).toContain(escapeHtml(describeAlert(pending).text));
    expect(shown[1]).toContain(escapeHtml(describeAlert(infeasible).text));
  });

  it('sem alertas, não desenha nada', () => {
    expect(render([])).toBe('');
  });
});
