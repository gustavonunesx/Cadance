import type { JSX } from 'react';
import { AppNav } from '@/components/app-nav';
import { listActivitiesWithSteps } from '@/lib/activities/queries';
import { requireUser } from '@/lib/auth';
import { getAvailability } from '@/lib/availability';
import { APP_TIME_ZONE, dateInTimeZone } from '@/lib/dates';
import { db } from '@/lib/db';
import { listLogsSince } from '@/lib/execution/queries';
import { buildSchedulerInput, buildTodayPlan, checkForRisks } from '@/lib/planning';
import { generateSchedule } from '@/lib/scheduler';
import { TodayView } from './today-view';

/** Logs lidos do banco; `checkForRisks` só considera os de hoje no fuso do dono. */
const RECENT_LOGS_MS = 2 * 24 * 60 * 60 * 1000;

export default async function HojePage(): Promise<JSX.Element> {
  const { userId } = await requireUser();
  const now = new Date();
  // Nunca `toISOString()`: em UTC, depois das 21 h no Brasil já é amanhã.
  const today = dateInTimeZone(now, APP_TIME_ZONE);
  const [activities, availability, logs] = await Promise.all([
    listActivitiesWithSteps(db, userId),
    getAvailability(db, userId),
    listLogsSince(db, userId, new Date(now.getTime() - RECENT_LOGS_MS)),
  ]);
  // Replanejar é rodar o mesmo algoritmo a partir de hoje cada vez que a tela abre (SPEC-ATV §8).
  const result = generateSchedule(buildSchedulerInput(activities, availability, today));
  const alerts = checkForRisks({ result, activities, logs, today, timeZone: APP_TIME_ZONE });
  const periods = buildTodayPlan(result, activities, availability, today);

  return (
    <>
      <AppNav current="hoje" />
      <main className="mx-auto w-full max-w-[480px] px-4 pt-5 max-md:pb-tabbar md:pb-12 lg:max-w-[1280px] lg:px-6 lg:pt-8 lg:pb-16">
        <TodayView
          now={now}
          periods={periods}
          hasRoutine={availability.some((slot) => slot.hours > 0)}
          alerts={alerts}
        />
      </main>
    </>
  );
}
