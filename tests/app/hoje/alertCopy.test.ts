import { describe, it, expect } from 'vitest';
import { copyText, describeAlert } from '@/app/hoje/alert-copy';
import type { AlertCopy } from '@/app/hoje/alert-copy';
import type { RiskAlert } from '@/lib/planning/checkForRisks';

const ACTIVITY = { activityId: 'atividade-1', activityTitle: 'Projeto X' };
const ACTIVITY_HREF = '/atividades/atividade-1';

type InfeasibleAlert = Extract<RiskAlert, { kind: 'inviavel' }>;

function infeasible(overrides: Partial<InfeasibleAlert> = {}): InfeasibleAlert {
  return {
    kind: 'inviavel',
    ...ACTIVITY,
    deficitMinutes: 112,
    stretchDeadlineTo: '2026-12-09',
    addMinutesPerDay: 112,
    cutScopeMinutes: 112,
    ...overrides,
  };
}

/** O que a pessoa lê de um alerta: as durações viram texto ("1h52"), como nos leitores de tela. */
function readable(copy: AlertCopy) {
  return {
    tone: copy.tone,
    kicker: copy.kicker,
    title: copy.title,
    body: copyText(copy.body),
    exits: copy.exits.map((exit) => copyText(exit)),
    cta: copy.cta,
    href: copy.href,
  };
}

// Copy aprovada pelo dono nas maquetes: os textos ficam fixados aqui.
describe('describeAlert', () => {
  it('inviabilidade: tom crítico, o que falta, as três saídas, o convite e o link da atividade', () => {
    expect(readable(describeAlert(infeasible()))).toEqual({
      tone: 'critico',
      kicker: 'Prazo em risco',
      title: 'Projeto X não fecha no prazo',
      body: 'Faltam 1h52 para concluir a tempo. Saídas:',
      exits: ['Estender o prazo até 09/12', 'Somar 1h52 por dia', 'Cortar 1h52 do escopo'],
      cta: 'Abrir atividade',
      href: ACTIVITY_HREF,
    });
  });

  it('inviabilidade: cada saída mostra o número dela', () => {
    const alert = infeasible({ deficitMinutes: 200, addMinutesPerDay: 40, cutScopeMinutes: 180 });

    const { body, exits } = readable(describeAlert(alert));

    expect(body).toBe('Faltam 3h20 para concluir a tempo. Saídas:');
    expect(exits).toEqual(['Estender o prazo até 09/12', 'Somar 40 min por dia', 'Cortar 3h do escopo']);
  });

  it('inviabilidade: cada duração vai numa peça própria, para a tela escrevê-la em mono', () => {
    const alert = infeasible({ deficitMinutes: 200, addMinutesPerDay: 40, cutScopeMinutes: 180 });

    const copy = describeAlert(alert);

    expect(copy.body).toEqual(['Faltam ', { minutes: 200 }, ' para concluir a tempo. Saídas:']);
    expect(copy.exits).toEqual([
      ['Estender o prazo até 09/12'],
      ['Somar ', { minutes: 40 }, ' por dia'],
      ['Cortar ', { minutes: 180 }, ' do escopo'],
    ]);
  });

  it('inviabilidade sem data para esticar: o alerta continua, com as outras duas saídas', () => {
    expect(readable(describeAlert(infeasible({ stretchDeadlineTo: null })))).toEqual({
      tone: 'critico',
      kicker: 'Prazo em risco',
      title: 'Projeto X não fecha no prazo',
      body: 'Faltam 1h52 para concluir a tempo. Saídas:',
      exits: ['Somar 1h52 por dia', 'Cortar 1h52 do escopo'],
      cta: 'Abrir atividade',
      href: ACTIVITY_HREF,
    });
  });

  it('etapa que passou do estimado: pede para reestimar ou concluir', () => {
    const alert: RiskAlert = {
      kind: 'passou_do_estimado',
      ...ACTIVITY,
      stepTitle: 'Ler capítulo 2',
      estimatedMinutes: 90,
      actualMinutes: 100,
    };

    expect(readable(describeAlert(alert))).toEqual({
      tone: 'atencao',
      kicker: null,
      title: 'Etapa passou do estimado',
      body: '“Ler capítulo 2” (Projeto X) já levou 1h40 de 1h30 estimados. Reestime ou conclua a etapa.',
      exits: [],
      cta: null,
      href: ACTIVITY_HREF,
    });
  });

  it('divergência de hoje: compara a sessão com o que faltava pela estimativa', () => {
    const alert: RiskAlert = {
      kind: 'divergencia',
      ...ACTIVITY,
      stepTitle: 'Ler capítulo 2',
      plannedMinutes: 60,
      actualMinutes: 100,
    };

    expect(readable(describeAlert(alert))).toEqual({
      tone: 'atencao',
      kicker: null,
      title: 'Sessão acima do planejado',
      body: 'Hoje, “Ler capítulo 2” levou 1h40, e pela estimativa faltava 1h. Vale rever as próximas etapas de Projeto X.',
      exits: [],
      cta: null,
      href: ACTIVITY_HREF,
    });
  });

  it.each([
    [1, '1 etapa aguarda sua aprovação e ainda não entra no cronograma.'],
    [3, '3 etapas aguardam sua aprovação e ainda não entram no cronograma.'],
  ])('%i etapa(s) aguardando aprovação', (pendingSteps, body) => {
    expect(readable(describeAlert({ kind: 'aguardando_aprovacao', pendingSteps }))).toEqual({
      tone: 'info',
      kicker: null,
      title: 'Aguardando aprovação',
      body,
      exits: [],
      cta: null,
      href: '/atividades',
    });
  });

  it.each([
    [['a'], '1 etapa sem estimativa não entrou neste plano.'],
    [['a', 'b'], '2 etapas sem estimativa não entraram neste plano.'],
  ])('etapas sem estimativa: %j', (stepIds, body) => {
    expect(readable(describeAlert({ kind: 'sem_estimativa', stepIds }))).toEqual({
      tone: 'info',
      kicker: null,
      title: 'Sem estimativa',
      body,
      exits: [],
      cta: null,
      href: '/atividades',
    });
  });
});

describe('copyText', () => {
  it('junta os pedaços e escreve cada duração como "1h30", "40 min" ou "1h"', () => {
    const parts = ['Faltam ', { minutes: 90 }, ', depois ', { minutes: 40 }, ' e ', { minutes: 60 }, '.'];

    expect(copyText(parts)).toBe('Faltam 1h30, depois 40 min e 1h.');
  });
});
