import { notFound } from 'next/navigation';
import type { JSX } from 'react';
import { z } from 'zod';
import { AppNav } from '@/components/app-nav';
import { getActivityWithSteps } from '@/lib/activities/queries';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { PlanReview } from './plan-review';

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }): Promise<JSX.Element> {
  const { userId } = await requireUser();

  // Id malformado faria o banco lançar erro. "Não existe" e "é de outro usuário" dão o mesmo 404.
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  // Sem `user_id`: a leitura não o devolve, então nada a filtrar antes de ir para o navegador.
  const activity = await getActivityWithSteps(db, userId, id.data);
  if (activity === null) notFound();

  return (
    <>
      <AppNav current="atividades" />
      <main className="mx-auto w-full max-w-[480px] px-4 pt-4 pb-12">
        <PlanReview activity={activity} />
      </main>
    </>
  );
}
