import type { JSX } from 'react';
import { Duration } from '@/components/duration';
import { ProgressBar } from '@/components/progress-bar';
import type { DaySummary } from './day-summary';

const HEADING_ID = 'folga-do-dia';

/** A folga do dia sempre à vista: a barra mostra quanto do livre já está planejado, e nunca chega a encher o dia. */
export function DaySummaryCard({ summary }: { summary: DaySummary }): JSX.Element {
  const { availableMinutes, plannedMinutes, slackMinutes, plannedPercent } = summary;

  // Celular: título e folga numa linha, barra e números embaixo. Computador (`lg`): uma faixa só.
  return (
    <section
      aria-labelledby={HEADING_ID}
      className="rounded-[14px] border border-border bg-card px-3.5 pt-3.5 pb-4 lg:flex lg:flex-wrap lg:items-center lg:gap-x-8 lg:gap-y-4 lg:px-5 lg:py-4"
    >
      <div className="flex items-baseline justify-between gap-3 lg:justify-start lg:gap-4">
        <h2 id={HEADING_ID} className="text-[15px] font-bold">
          Folga do dia
        </h2>
        <Duration minutes={slackMinutes} className="text-[22px] lg:text-2xl" />
      </div>
      <div className="mt-3 lg:mt-0 lg:min-w-60 lg:flex-1">
        <ProgressBar percent={plannedPercent} size="md" hatched />
      </div>
      <p className="mt-2.5 flex justify-between gap-3 text-[13px] text-muted-foreground lg:mt-0 lg:justify-start lg:gap-0 lg:text-sm">
        <span>
          Planejado <Duration minutes={plannedMinutes} />
        </span>
        <span aria-hidden="true" className="hidden whitespace-pre lg:inline">
          {' · '}
        </span>
        <span>
          Livre <Duration minutes={availableMinutes} />
        </span>
      </p>
    </section>
  );
}
