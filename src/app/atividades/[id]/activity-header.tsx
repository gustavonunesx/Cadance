import type { JSX, ReactNode } from 'react';
import { AlertCircleIcon, InfoIcon } from '@/components/icons';
import { CATEGORY_LABELS } from '@/lib/activities/labels';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { cn } from '@/lib/utils';

const NO_PROPOSAL_MESSAGE =
  'A IA não conseguiu propor etapas agora. Divida a atividade em etapas e estime cada uma, em minutos, para aprová-las.';

/** Aviso em caixa com ícone à esquerda. A cor da caixa e a do ícone vêm de quem chama; o sentido vem sempre do texto. */
function Notice({
  className,
  icon,
  children,
}: {
  className: string;
  icon: ReactNode;
  children: ReactNode;
}): JSX.Element {
  return (
    <p className={cn('mt-4 flex items-start gap-2.5 rounded-[14px] border px-3.5 py-3 text-sm', className)}>
      {icon}
      <span>{children}</span>
    </p>
  );
}

/** "1 etapa", "5 etapas". */
function formatStepCount(count: number): string {
  return `${count} ${count === 1 ? 'etapa' : 'etapas'}`;
}

/** Título, categoria, descrição e o que a IA disse da proposta (o aviso, quando ela não propôs nada, e a justificativa). */
export function ActivityHeader({ activity }: { activity: ActivityWithSteps }): JSX.Element {
  const { title, category, clientLabel, description, aiJustification, planSavedAt, steps } = activity;
  // Só a proposta manual (P2) avisa que a IA falhou. Justificativa nula sozinha não é falha da IA (`parseProposal` a
  // grava quando a IA propõe etapas e a deixa em branco), e depois de o dono salvar o plano o aviso já não tem o que dizer.
  const isManualProposal =
    aiJustification === null && planSavedAt === null && steps.every((step) => step.estimatedMinutes === null);
  // Proposta da IA que o dono ainda não revisou: depois do primeiro salvamento o plano já é dele.
  const isPendingAiProposal = planSavedAt === null && !isManualProposal;

  return (
    <header>
      <h1 className="text-[28px] leading-[1.15] font-bold break-words text-balance lg:text-[32px]">{title}</h1>
      <p className="mt-1 text-sm break-words text-muted-foreground">
        {CATEGORY_LABELS[category]}
        {clientLabel !== null && ` · ${clientLabel}`}
      </p>
      {description !== null && <p className="mt-3 break-words whitespace-pre-line">{description}</p>}
      {isManualProposal && (
        <Notice className="border-warning/35 bg-warning/15" icon={<AlertCircleIcon className="mt-px text-warning" />}>
          {NO_PROPOSAL_MESSAGE}
        </Notice>
      )}
      {isPendingAiProposal && (
        <Notice className="border-indigo-400/45 bg-primary/15" icon={<InfoIcon className="mt-px text-indigo-300" />}>
          A IA propôs <strong>{formatStepCount(steps.length)}</strong>. Nada entra no cronograma até você aprovar.
        </Notice>
      )}
      {aiJustification !== null && (
        <section className="mt-3 rounded-[14px] border border-border bg-card px-3.5 py-3">
          <h2 className="mb-1 text-[15px] font-bold">Por que esta proposta</h2>
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{aiJustification}</p>
        </section>
      )}
    </header>
  );
}
