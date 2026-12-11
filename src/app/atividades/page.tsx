import Link from 'next/link';
import type { JSX } from 'react';
import { AppNav } from '@/components/app-nav';
import { ACTIVITY_STATUS_LABELS, CATEGORY_LABELS } from '@/lib/activities/labels';
import { listActivitiesWithSteps } from '@/lib/activities/queries';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { requireUser } from '@/lib/auth';
import { formatDayMonth } from '@/lib/dates';
import { db } from '@/lib/db';
import { NewActivityForm } from './new-activity-form';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
function pendingBadge(pendingSteps: number): string {
  return pendingSteps === 1 ? '1 etapa aguardando aprovação' : `${pendingSteps} etapas aguardando aprovação`;
}

function ActivityItem({ activity }: { activity: ActivityWithSteps }) {
  const { id, title, category, status, deadline, steps } = activity;
  // Mesma regra do alerta do Hoje: etapa desaprovada com tempo registrado foi tirada do cronograma de propósito.
  const pendingSteps = steps.filter((step) => step.approvedAt === null && step.actualMinutes === 0).length;

  return (
    <li>
      <Link
        href={`/atividades/${id}`}
        className="block rounded-[14px] border border-border bg-card px-3.5 py-3 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <span className="block font-bold break-words">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {CATEGORY_LABELS[category]} · {ACTIVITY_STATUS_LABELS[status]} ·{' '}
          {deadline === null ? 'Sem prazo' : `Prazo ${formatDayMonth(deadline)}`}
        </span>
        {pendingSteps > 0 && (
          <span className="mt-2 inline-block rounded-full border border-warning/35 bg-warning/15 px-2.5 py-0.5 text-[13px] text-warning">
            {pendingBadge(pendingSteps)}
          </span>
        )}
      </Link>
    </li>
  );
}

export default async function AtividadesPage(): Promise<JSX.Element> {
  const { userId } = await requireUser();
  const activities = await listActivitiesWithSteps(db, userId);

  return (
    <>
      <AppNav current="atividades" />
      <main className="mx-auto w-full max-w-[480px] px-4 pt-4 pb-12">
        <h1 className="mb-4 text-[28px] font-bold">Atividades</h1>
        {activities.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma atividade ainda.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {activities.map((activity) => (
              <ActivityItem key={activity.id} activity={activity} />
            ))}
          </ul>
        )}
        <h2 className="mt-8 mb-3 text-lg font-bold">Nova atividade</h2>
        <NewActivityForm />
      </main>
    </>
  );
}
