import { describe, expect, it } from 'vitest';
import { summarizeProgress } from '@/app/atividades/activity-progress';
import { stepRecord } from '../../helpers/activityBuilders';

const proposed = { approvedAt: null };

describe('progresso de uma atividade (barra e "X de Y etapas" da lista)', () => {
  it('sem etapas não há progresso a mostrar', () => {
    expect(summarizeProgress([])).toBeNull();
  });

  it('só propostas (nada aprovado ainda): não há progresso a mostrar', () => {
    const steps = [stepRecord({ ...proposed, id: 'a' }), stepRecord({ ...proposed, id: 'b' })];

    expect(summarizeProgress(steps)).toBeNull();
  });

  it('etapa aprovada sem estimativa fica fora da conta: nem no total, nem nas concluídas, nem no tempo', () => {
    const withEstimate = stepRecord({ id: 'a', estimatedMinutes: 60, actualMinutes: 30 });
    const withoutEstimate = stepRecord({ id: 'b', estimatedMinutes: null, actualMinutes: 90, status: 'concluida' });

    expect(summarizeProgress([withoutEstimate])).toBeNull();
    expect(summarizeProgress([withEstimate, withoutEstimate])).toEqual({
      approvedSteps: 1,
      doneSteps: 0,
      actualMinutes: 30,
      estimatedMinutes: 60,
      percent: 50,
    });
  });

  it('etapa fora do cronograma (sem aprovação) não entra na conta, nem com tempo registrado', () => {
    const steps = [
      stepRecord({ id: 'a', estimatedMinutes: 60, actualMinutes: 30 }),
      stepRecord({ ...proposed, id: 'b', estimatedMinutes: 120, actualMinutes: 45 }),
    ];

    expect(summarizeProgress(steps)).toEqual({
      approvedSteps: 1,
      doneSteps: 0,
      actualMinutes: 30,
      estimatedMinutes: 60,
      percent: 50,
    });
  });

  it('conta as concluídas só entre as aprovadas (uma concluída e depois desaprovada sai da conta)', () => {
    const steps = [
      stepRecord({ id: 'a', status: 'concluida', estimatedMinutes: 60, actualMinutes: 50 }),
      stepRecord({ id: 'b', status: 'em_andamento', estimatedMinutes: 30, actualMinutes: 10 }),
      stepRecord({ id: 'c', status: 'pendente', estimatedMinutes: 30 }),
      stepRecord({ ...proposed, id: 'd', status: 'concluida', estimatedMinutes: 30, actualMinutes: 30 }),
    ];

    expect(summarizeProgress(steps)).toEqual({
      approvedSteps: 3,
      doneSteps: 1,
      actualMinutes: 60,
      estimatedMinutes: 120,
      percent: 50,
    });
  });

  it('passou da estimativa: a porcentagem trava em 100, mas o tempo registrado continua verdadeiro', () => {
    const progress = summarizeProgress([stepRecord({ estimatedMinutes: 60, actualMinutes: 150 })]);

    expect(progress).toMatchObject({ actualMinutes: 150, estimatedMinutes: 60, percent: 100 });
  });

  it('sem tempo registrado a porcentagem é zero', () => {
    expect(summarizeProgress([stepRecord({ estimatedMinutes: 60, actualMinutes: 0 })])?.percent).toBe(0);
  });

  it.each([
    [165, 310, 53], // 53,2: arredonda para baixo (a atividade da maquete: 2h45 de 5h10)
    [300, 450, 67], // 66,7: arredonda para cima
    [50, 540, 9],
    [1, 8, 13], // 12,5: o meio sobe
  ])('arredonda a porcentagem ao inteiro mais próximo (%i de %i min = %i%%)', (actual, estimated, percent) => {
    const progress = summarizeProgress([stepRecord({ estimatedMinutes: estimated, actualMinutes: actual })]);

    expect(progress?.percent).toBe(percent);
  });

  it('estimativa somada zero não divide por zero: a porcentagem é 0', () => {
    const progress = summarizeProgress([stepRecord({ estimatedMinutes: 0, actualMinutes: 30 })]);

    expect(progress?.percent).toBe(0);
  });
});
