import Link from 'next/link';
import type { JSX } from 'react';
import { Chip } from '@/components/chip';
import { Duration } from '@/components/duration';
import { AlertCircleIcon, CheckIcon, ChevronRightIcon } from '@/components/icons';
import { ProgressBar } from '@/components/progress-bar';
import { ACTIVITY_STATUS_LABELS, CATEGORY_LABELS } from '@/lib/activities/labels';
import { isAwaitingApproval } from '@/lib/activities/mapping';
import type { ActivityStatus, ActivityWithSteps } from '@/lib/activities/types';
import { formatDayMonth } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { summarizeProgress } from './activity-progress';
import type { ActivityProgress } from './activity-progress';

/**
 * Uma só estrutura, duas formas. Celular: cartão em grade de duas colunas (título e seta na primeira linha, progresso e
 * selos embaixo, de ponta a ponta). `lg`: linha de tabela em quatro colunas (título e meta, progresso, selos, seta),
 * dentro do contêiner com borda que a lista desenha. Cada parte do `lg` fixa a própria coluna: sem progresso a segunda
 * fica vazia e os selos continuam na terceira. O contêiner corta o que passa dele (`overflow-hidden`), por isso o
 * contorno do foco da linha vai para dentro.
 */
const ITEM_CLASS = cn(
  'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-3 rounded-[14px] border border-border bg-card p-3.5 hover:border-primary',
  'lg:grid-cols-[minmax(0,1.3fr)_minmax(200px,1fr)_250px_20px] lg:items-center lg:gap-x-6 lg:rounded-none lg:border-0 lg:bg-transparent lg:px-5 lg:py-4',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid lg:focus-visible:-outline-offset-2',
);

function pendingBadge(pendingSteps: number): string {
  return pendingSteps === 1 ? '1 etapa aguardando aprovação' : `${pendingSteps} etapas aguardando aprovação`;
}

/** "1 de 4 etapas"; com uma só etapa aprovada, "0 de 1 etapa". */
function stepCountLabel({ doneSteps, approvedSteps }: ActivityProgress): string {
  return `${doneSteps} de ${approvedSteps} ${approvedSteps === 1 ? 'etapa' : 'etapas'}`;
}

/** "Pausada" e "Concluída" são o grupo da lista; no item viram selo. A atividade ativa não leva selo de situação. */
function StatusChip({ status }: { status: ActivityStatus }): JSX.Element | null {
  if (status === 'pausado') return <Chip>{ACTIVITY_STATUS_LABELS.pausado}</Chip>;
  if (status === 'concluido') {
    return (
      <Chip tone="ok" icon={<CheckIcon size={14} />}>
        {ACTIVITY_STATUS_LABELS.concluido}
      </Chip>
    );
  }
  return null;
}

export function ActivityItem({ activity }: { activity: ActivityWithSteps }): JSX.Element {
  const { id, title, category, status, deadline, steps } = activity;
  const pendingSteps = steps.filter(isAwaitingApproval).length; // a mesma regra do alerta do Hoje
  const progress = summarizeProgress(steps);
  const hasBadges = pendingSteps > 0 || status !== 'ativo';

  return (
    <li>
      <Link href={`/atividades/${id}`} className={ITEM_CLASS}>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <h3 className="text-base leading-[1.3] font-bold break-words">{title}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {CATEGORY_LABELS[category]} · {deadline === null ? 'Sem prazo' : `Prazo ${formatDayMonth(deadline)}`}
          </p>
        </div>
        <ChevronRightIcon size={18} className="mt-0.5 text-muted-foreground lg:col-start-4 lg:row-start-1 lg:mt-0" />
        {/* Atividade concluída não repete o progresso: o selo "Concluída" já diz tudo. */}
        {progress !== null && status !== 'concluido' && (
          <div className="col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
            <ProgressBar percent={progress.percent} />
            <p className="mt-2 text-[13px] text-muted-foreground">
              {stepCountLabel(progress)} · <Duration minutes={progress.actualMinutes} /> de{' '}
              <Duration minutes={progress.estimatedMinutes} />
            </p>
          </div>
        )}
        {hasBadges && (
          <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1 lg:col-start-3 lg:row-start-1">
            {pendingSteps > 0 && (
              <Chip tone="warn" icon={<AlertCircleIcon size={14} />}>
                {pendingBadge(pendingSteps)}
              </Chip>
            )}
            <StatusChip status={status} />
          </div>
        )}
      </Link>
    </li>
  );
}
