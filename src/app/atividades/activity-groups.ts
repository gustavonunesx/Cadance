import type { ActivityStatus, ActivityWithSteps } from '@/lib/activities/types';

/** Uma lista por situação. Todas as chaves existem sempre: quem desenha a tela decide ocultar a vazia. */
export type ActivityGroups = Record<ActivityStatus, ActivityWithSteps[]>;

/** Separa as atividades pela situação, mantendo dentro de cada grupo a ordem em que chegaram. */
export function groupActivitiesByStatus(activities: readonly ActivityWithSteps[]): ActivityGroups {
  return {
    ativo: activities.filter((activity) => activity.status === 'ativo'),
    pausado: activities.filter((activity) => activity.status === 'pausado'),
    concluido: activities.filter((activity) => activity.status === 'concluido'),
  };
}
