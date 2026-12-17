import Link from 'next/link';
import type { JSX } from 'react';
import { AppNav } from '@/components/app-nav';
import { ChevronLeftIcon } from '@/components/icons';
import { requireUser } from '@/lib/auth';
import { NewActivityForm } from '../new-activity-form';

export default async function NewActivityPage(): Promise<JSX.Element> {
  await requireUser();

  return (
    <>
      <AppNav current="atividades" mobile="hidden" />
      <main className="mx-auto w-full max-w-[480px] px-4 pt-3 pb-40 md:pb-12">
        <Link
          href="/atividades"
          className="mb-1.5 -ml-1.5 inline-flex min-h-11 items-center gap-0.5 pr-3 pl-1.5 text-[15px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          <ChevronLeftIcon />
          Atividades
        </Link>
        <h1 className="text-[28px] leading-[1.15] font-bold text-balance">Nova atividade</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Descreva o que precisa fazer. A IA propõe as etapas e as estimativas; nada entra no cronograma até você aprovar.
        </p>
        <NewActivityForm />
      </main>
    </>
  );
}
