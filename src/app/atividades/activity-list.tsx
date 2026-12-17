import type { JSX } from 'react';
import type { ActivityStatus, ActivityWithSteps } from '@/lib/activities/types';
import { groupActivitiesByStatus } from './activity-groups';
import { ActivityItem } from './activity-item';

/** A ordem em que os grupos aparecem e o título de cada um. */
const GROUPS: readonly { status: ActivityStatus; title: string }[] = [
  { status: 'ativo', title: 'Ativas' },
  { status: 'pausado', title: 'Pausadas' },
  { status: 'concluido', title: 'Concluídas' },
];

/**
 * Atividades por situação, só os grupos que têm alguma. Celular: uma lista de cartões por grupo. `lg`: cada grupo é um
 * único contêiner com borda, e os itens viram as linhas separadas por um fio.
 */
export function ActivityList({ activities }: { activities: readonly ActivityWithSteps[] }): JSX.Element {
  const groups = groupActivitiesByStatus(activities);

  return (
    <>
      {GROUPS.filter(({ status }) => groups[status].length > 0).map(({ status, title }) => (
        <section key={status} className="mt-6 lg:mt-8">
          <h2 className="mb-2.5 text-sm font-bold text-muted-foreground lg:mb-3">{`${title} · ${groups[status].length}`}</h2>
          <ul className="flex flex-col gap-3 lg:gap-0 lg:divide-y lg:divide-border lg:overflow-hidden lg:rounded-[14px] lg:border lg:border-border lg:bg-card">
            {groups[status].map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
