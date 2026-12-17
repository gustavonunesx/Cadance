import type { JSX } from 'react';
import { ListChecksIcon } from '@/components/icons';
import { NewActivityLink } from './new-activity-link';

/** A lista de quem ainda não cadastrou nada: um cartão que leva ao cadastro. */
export function EmptyActivities(): JSX.Element {
  return (
    <section className="mt-5 flex flex-col items-start gap-3.5 rounded-[14px] border border-border bg-card px-4 py-5 lg:max-w-[560px]">
      <ListChecksIcon size={28} className="text-indigo-400" />
      <div>
        <h2 className="text-lg leading-tight font-bold">Nenhuma atividade ainda</h2>
        <p className="mt-1.5 text-[15px] text-muted-foreground">
          Cadastre a primeira: a IA propõe as etapas e as estimativas, e você aprova.
        </p>
      </div>
      <NewActivityLink className="px-[18px] text-[15px]" />
    </section>
  );
}
