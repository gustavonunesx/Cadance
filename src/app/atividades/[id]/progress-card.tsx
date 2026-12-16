import type { JSX } from 'react';
import { Chip } from '@/components/chip';
import { Duration } from '@/components/duration';
import { ProgressBar } from '@/components/progress-bar';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { formatDayMonth } from '@/lib/dates';
import { summarizeProgress } from '../activity-progress';

/**
 * Quanto do plano já foi feito, do que está gravado (não do rascunho). Só depois de o dono salvar o plano e havendo
 * etapa aprovada: antes disso não há o que medir.
 */
export function ProgressCard({ activity }: { activity: ActivityWithSteps }): JSX.Element | null {
  const { planSavedAt, deadline, steps } = activity;
  const progress = planSavedAt === null ? null : summarizeProgress(steps);
  if (progress === null) return null;

  const { approvedSteps, doneSteps, actualMinutes, estimatedMinutes, percent } = progress;
  return (
    <section aria-labelledby="progress-heading" className="mt-4 rounded-[14px] border border-border bg-card p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="progress-heading" className="text-[15px] font-bold">
          Progresso
        </h2>
        {deadline !== null && <Chip>{`Prazo ${formatDayMonth(deadline)}`}</Chip>}
      </div>
      <div className="mt-3">
        <ProgressBar percent={percent} />
        <p className="mt-2 text-[13px] text-muted-foreground">
          {`${doneSteps} de ${approvedSteps} ${approvedSteps === 1 ? 'etapa' : 'etapas'} · `}
          <Duration minutes={actualMinutes} /> de <Duration minutes={estimatedMinutes} />
        </p>
      </div>
    </section>
  );
}
