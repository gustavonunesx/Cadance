import type { JSX } from 'react';
import { AppNav } from '@/components/app-nav';
import { listActivitiesWithSteps } from '@/lib/activities/queries';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { ActivityList } from './activity-list';
import { EmptyActivities } from './empty-activities';
import { NewActivityLink } from './new-activity-link';

export default async function AtividadesPage(): Promise<JSX.Element> {
  const { userId } = await requireUser();
  const activities = await listActivitiesWithSteps(db, userId);

  return (
    <>
      <AppNav current="atividades" />
      <main className="mx-auto w-full max-w-[480px] px-4 pt-5 max-md:pb-tabbar md:pb-12 lg:max-w-[1280px] lg:px-6 lg:pt-8 lg:pb-16">
        <header className="flex flex-wrap items-center justify-between gap-3 lg:gap-4">
          <h1 className="text-[28px] leading-[1.15] font-bold text-balance lg:text-[32px]">Atividades</h1>
          {activities.length > 0 && <NewActivityLink />}
        </header>
        {activities.length === 0 ? <EmptyActivities /> : <ActivityList activities={activities} />}
      </main>
    </>
  );
}
