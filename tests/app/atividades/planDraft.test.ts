import { describe, expect, it } from 'vitest';
import {
  editDraftStep,
  isDraftStale,
  shouldSuggestConclusion,
  toDraft,
  toPlanPayload,
} from '@/app/atividades/[id]/plan-draft';
import type { Draft } from '@/app/atividades/[id]/plan-draft';
import { activityWithSteps, stepRecord } from '../../helpers/activityBuilders';

const proposed = { approvedAt: null };
const unestimated = { ...proposed, estimatedMinutes: null };
const SAVED_AT = new Date('2026-12-02T12:00:00Z');

describe('rascunho da revisão (o que a tela mostra e manda)', () => {
  it('proposta nova: só as etapas com estimativa já vêm marcadas para aprovar (A14)', () => {
    const activity = activityWithSteps({
      steps: [stepRecord({ ...proposed, id: 'a' }), stepRecord({ ...unestimated, id: 'b' })],
    });

    expect(toDraft(activity).steps).toMatchObject([
      { id: 'a', minutes: '60', approved: true },
      { id: 'b', minutes: '', approved: false },
    ]);
  });

  it('plano já salvo: vale o que está gravado, mesmo sem nada aprovado nem tempo registrado', () => {
    const activity = activityWithSteps({
      planSavedAt: SAVED_AT,
      steps: [stepRecord({ ...proposed, id: 'a' }), stepRecord({ id: 'b' })],
    });

    expect(toDraft(activity).steps.map((step) => step.approved)).toEqual([false, true]);
  });

  it('minutos em texto viram inteiro, ou nulo quando o campo está vazio', () => {
    const draft = toDraft(activityWithSteps({ steps: [stepRecord({ id: 'a' }), stepRecord({ id: 'b' })] }));
    const typed = { ...draft, steps: [{ ...draft.steps[0], minutes: ' 45 ' }, { ...draft.steps[1], minutes: ' ' }] };

    expect(toPlanPayload(typed).steps.map((step) => step.estimatedMinutes)).toEqual([45, null]);
  });

  const done = { status: 'concluida' as const };

  it.each([
    ['todas as aprovadas concluídas', { steps: [stepRecord(done), stepRecord(proposed)] }, true],
    ['uma aprovada pendente', { steps: [stepRecord(done), stepRecord()] }, false],
    ['nenhuma aprovada', { steps: [stepRecord(proposed)] }, false],
    ['atividade já concluída', { status: 'concluido' as const, steps: [stepRecord(done)] }, false],
  ])('sugestão de concluir a atividade (%s) (P5)', (_case, overrides, expected) => {
    expect(shouldSuggestConclusion(activityWithSteps(overrides))).toBe(expected);
  });
});

describe('estimativa digitada na revisão', () => {
  /** Primeira revisão: 'a' veio com estimativa (marcada) e 'b' sem (desmarcada). */
  function firstReview(): Draft {
    return toDraft(
      activityWithSteps({
        steps: [stepRecord({ ...proposed, id: 'a' }), stepRecord({ ...unestimated, id: 'b' })],
      }),
    );
  }

  function type(draft: Draft, key: string, minutes: string, isNeverSaved = true): Draft {
    return editDraftStep(draft, key, { minutes }, isNeverSaved);
  }

  function check(draft: Draft, key: string, approved: boolean): Draft {
    return editDraftStep(draft, key, { approved }, true);
  }

  it('numa etapa que veio sem estimativa, a primeira válida marca "Aprovar" só nela', () => {
    const draft = type(firstReview(), 'b', '45');

    expect(draft.steps[1]).toMatchObject({ minutes: '45', approved: true });
    expect(draft.steps[0]).toEqual(firstReview().steps[0]);
  });

  it.each(['', ' ', '0', '481', '4.5', 'abc'])('texto que não é estimativa (%j) não marca', (minutes) => {
    expect(type(firstReview(), 'b', minutes).steps[1].approved).toBe(false);
  });

  it('só marca uma vez: desmarcada pelo dono depois, continua desmarcada', () => {
    const unchecked = check(type(firstReview(), 'b', '4'), 'b', false);

    expect(type(type(unchecked, 'b', ''), 'b', '45').steps[1].approved).toBe(false);
  });

  it('quem mexeu na caixa antes de digitar decidiu: digitar não marca', () => {
    const decided = check(check(firstReview(), 'b', true), 'b', false);

    expect(type(decided, 'b', '45').steps[1].approved).toBe(false);
  });

  it('num plano já salvo, digitar não marca', () => {
    expect(type(firstReview(), 'b', '45', false).steps[1].approved).toBe(false);
  });

  it('etapa que veio com estimativa e foi desmarcada não volta a marcar', () => {
    const cleared = type(check(firstReview(), 'a', false), 'a', '');

    expect(type(cleared, 'a', '30').steps[0].approved).toBe(false);
  });
});

// A tela refaz o rascunho quando `isDraftStale`. Sem isso, depois de salvar o rascunho continuaria com `id: null` nas
// etapas novas e o 2º "Aprovar plano" as mandaria como novas outra vez (`plan_outdated`).
describe('rascunho desatualizado em relação ao que está gravado', () => {
  const stepsOf = (...ids: string[]) => ids.map((id) => stepRecord({ id }));
  /** O rascunho como a tela o monta ao abrir a atividade com as etapas `ids`. */
  const draftOf = (...ids: string[]) => toDraft(activityWithSteps({ steps: stepsOf(...ids) }));

  it('mesmos ids, na mesma ordem: o rascunho vale, e o que o dono digitou fica', () => {
    expect(isDraftStale(draftOf('a', 'b'), stepsOf('a', 'b'))).toBe(false);
  });

  it('etapa nova que voltou do servidor com id depois de salvar: refaz o rascunho', () => {
    const typed = {
      ...draftOf('a'),
      steps: [...draftOf('a').steps, { key: 'new-1', id: null, title: 'Revisar', minutes: '30', approved: true }],
    };

    expect(isDraftStale(typed, stepsOf('a', 'c'))).toBe(true);
  });

  it('etapa removida e salva: refaz o rascunho', () => {
    expect(isDraftStale(draftOf('a', 'b'), stepsOf('a'))).toBe(true);
  });

  it('o rascunho refeito já não está desatualizado (senão a tela refaria o rascunho sem parar)', () => {
    const saved = activityWithSteps({ steps: stepsOf('a', 'c') });

    expect(isDraftStale(toDraft(saved), saved.steps)).toBe(false);
  });
});
