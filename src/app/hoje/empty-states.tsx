import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { ClockIcon, SunIcon } from '@/components/icons';
import type { IconProps } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { OUTLINE_BUTTON_CLASS, PRIMARY_BUTTON_CLASS } from './control-styles';

interface EmptyCardProps {
  Icon: (props: IconProps) => JSX.Element;
  title: string;
  text: string;
  /** A ação: um `Link` com cara de botão. */
  children: ReactNode;
}

function EmptyCard({ Icon, title, text, children }: EmptyCardProps): JSX.Element {
  return (
    <section className="flex flex-col items-start gap-3.5 rounded-[14px] border border-border bg-card px-4 py-5 lg:max-w-[560px]">
      <Icon size={28} className="text-indigo-400" />
      <div>
        <h2 className="text-lg leading-tight font-bold">{title}</h2>
        <p className="mt-1.5 text-[15px] text-muted-foreground">{text}</p>
      </div>
      {children}
    </section>
  );
}

/** Nenhuma hora livre em nenhum dia da semana: sem rotina não há plano. */
export function EmptyRoutineCard(): JSX.Element {
  return (
    <EmptyCard Icon={ClockIcon} title="Sua rotina está vazia" text="Cadastre seus horários livres na Rotina.">
      <Link href="/rotina" className={cn(buttonVariants(), PRIMARY_BUTTON_CLASS)}>
        Abrir Rotina
      </Link>
    </EmptyCard>
  );
}

/** Há rotina, mas nenhuma etapa aprovada caiu em hoje. */
export function NothingPlannedCard(): JSX.Element {
  return (
    <EmptyCard
      Icon={SunIcon}
      title="Nada planejado para hoje"
      text="Quando houver etapas aprovadas no cronograma, elas aparecem aqui."
    >
      <Link href="/atividades" className={cn(buttonVariants({ variant: 'outline' }), OUTLINE_BUTTON_CLASS)}>
        Ver atividades
      </Link>
    </EmptyCard>
  );
}
