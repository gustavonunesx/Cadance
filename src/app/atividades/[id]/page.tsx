import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { JSX } from 'react';
import { z } from 'zod';
import { AppNav } from '@/components/app-nav';
import { ChevronLeftIcon } from '@/components/icons';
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
      {/* Tela de detalhe: no celular o menu de baixo dá lugar ao "Atividades" daqui e à ação fixa de "Aprovar plano". */}
      <AppNav current="atividades" mobile="hidden" />
      <main className="mx-auto w-full max-w-[480px] px-4 pt-3 pb-[170px] md:pt-6 lg:max-w-[1280px] lg:px-6 lg:pb-16">
        <Link
          href="/atividades"
          className="mb-1.5 -ml-1.5 inline-flex min-h-11 items-center gap-0.5 pr-3 pl-1.5 text-[15px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          <ChevronLeftIcon />
          Atividades
        </Link>
        <PlanReview activity={activity} />
      </main>
    </>
  );
}
