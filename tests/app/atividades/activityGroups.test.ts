import { describe, expect, it } from 'vitest';
import { groupActivitiesByStatus } from '@/app/atividades/activity-groups';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { activityWithSteps } from '../../helpers/activityBuilders';

function idsOf(activities: ActivityWithSteps[]): string[] {
  return activities.map((activity) => activity.id);
}

describe('lista de atividades agrupada por situação', () => {
  it('separa cada atividade no grupo da sua situação', () => {
    const groups = groupActivitiesByStatus([
      activityWithSteps({ id: 'ativa', status: 'ativo' }),
      activityWithSteps({ id: 'pausada', status: 'pausado' }),
      activityWithSteps({ id: 'concluida', status: 'concluido' }),
    ]);

    expect(idsOf(groups.ativo)).toEqual(['ativa']);
    expect(idsOf(groups.pausado)).toEqual(['pausada']);
    expect(idsOf(groups.concluido)).toEqual(['concluida']);
  });

  it('mantém a ordem recebida dentro de cada grupo, mesmo com as outras situações no meio', () => {
    const groups = groupActivitiesByStatus([
      activityWithSteps({ id: 'a1', status: 'ativo' }),
      activityWithSteps({ id: 'p1', status: 'pausado' }),
      activityWithSteps({ id: 'a2', status: 'ativo' }),
      activityWithSteps({ id: 'c1', status: 'concluido' }),
      activityWithSteps({ id: 'p2', status: 'pausado' }),
      activityWithSteps({ id: 'a3', status: 'ativo' }),
    ]);

    expect(idsOf(groups.ativo)).toEqual(['a1', 'a2', 'a3']);
    expect(idsOf(groups.pausado)).toEqual(['p1', 'p2']);
    expect(idsOf(groups.concluido)).toEqual(['c1']);
  });

  it('o grupo sem atividade vem vazio, e não ausente: quem o oculta é a tela', () => {
    const groups = groupActivitiesByStatus([activityWithSteps({ id: 'a1', status: 'ativo' })]);

    expect(groups.pausado).toEqual([]);
    expect(groups.concluido).toEqual([]);
  });

  it('lista vazia: os três grupos vazios', () => {
    expect(groupActivitiesByStatus([])).toEqual({ ativo: [], pausado: [], concluido: [] });
  });
});
