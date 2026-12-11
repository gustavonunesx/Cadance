import { describe, it, expect } from 'vitest';
import { describeAlert } from '@/app/hoje/alert-copy';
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

// COPY PROVISÓRIA (P16): os textos ficam fixados aqui até o dono confirmar.
describe('describeAlert', () => {
  it('inviabilidade: tom crítico, o que falta, as três saídas e o link da atividade', () => {
    expect(describeAlert(infeasible())).toEqual({
      tone: 'critico',
      text: '“Projeto X” não fecha no prazo: faltam 1h52. Saídas: estender o prazo até 09/12, somar 1h52 por dia ou cortar 1h52 do escopo.',
      href: ACTIVITY_HREF,
    });
  });

  it('inviabilidade: cada saída mostra o número dela', () => {
    const alert = infeasible({ deficitMinutes: 200, addMinutesPerDay: 40, cutScopeMinutes: 180 });

    expect(describeAlert(alert).text).toBe(
      '“Projeto X” não fecha no prazo: faltam 3h20. Saídas: estender o prazo até 09/12, somar 40 min por dia ou cortar 3h do escopo.',
    );
  });

  it('inviabilidade sem data para esticar: o alerta continua, com as outras duas saídas', () => {
    expect(describeAlert(infeasible({ stretchDeadlineTo: null }))).toEqual({
      tone: 'critico',
      text: '“Projeto X” não fecha no prazo: faltam 1h52. Saídas: somar 1h52 por dia ou cortar 1h52 do escopo.',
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

    expect(describeAlert(alert)).toEqual({
      tone: 'atencao',
      text: 'A etapa “Ler capítulo 2” (Projeto X) já levou 1h40 de 1h30 estimados. Reestime-a ou conclua-a.',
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

    expect(describeAlert(alert)).toEqual({
      tone: 'atencao',
      text: 'Hoje, “Ler capítulo 2” levou 1h40, e pela estimativa faltava 1h. Vale rever as próximas etapas de “Projeto X”.',
      href: ACTIVITY_HREF,
    });
  });

  it.each([
    [1, '1 etapa aguarda sua aprovação e ainda não entra no cronograma.'],
    [3, '3 etapas aguardam sua aprovação e ainda não entram no cronograma.'],
  ])('%i etapa(s) aguardando aprovação', (pendingSteps, text) => {
    expect(describeAlert({ kind: 'aguardando_aprovacao', pendingSteps })).toEqual({
      tone: 'info',
      text,
      href: '/atividades',
    });
  });

  it.each([
    [['a'], '1 etapa sem estimativa não entrou neste plano.'],
    [['a', 'b'], '2 etapas sem estimativa não entraram neste plano.'],
  ])('etapas sem estimativa: %j', (stepIds, text) => {
    expect(describeAlert({ kind: 'sem_estimativa', stepIds })).toEqual({ tone: 'info', text, href: '/atividades' });
  });
});
