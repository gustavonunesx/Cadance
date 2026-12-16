import type { JSX } from 'react';
import { Chip } from '@/components/chip';
import { Duration } from '@/components/duration';
import type { TodayBlock, TodayPeriod } from '@/lib/planning';
import type { Period } from '@/lib/scheduler';
import { BlockCard } from './block-card';

const PERIOD_LABELS: Record<Period, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };

interface PeriodSectionProps extends TodayPeriod {
  /** A próxima etapa do dia inteiro (`findNextBlock`): só o cartão dela leva o destaque. */
  nextBlock: TodayBlock | null;
}

/** O cabeçalho mostra a folga do período: o dia nunca aparece cheio. */
export function PeriodSection({
  period,
  availableMinutes,
  plannedMinutes,
  blocks,
  nextBlock,
}: PeriodSectionProps): JSX.Element {
  const headingId = `periodo-${period}`;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="text-lg leading-[1.2] font-bold">
          {PERIOD_LABELS[period]}
        </h2>
        {/* O `Chip` não quebra linha: "folga 24 min" fica sempre junto. */}
        <Chip>
          folga <Duration minutes={availableMinutes - plannedMinutes} />
        </Chip>
      </div>
      <p className="mt-1 mb-2.5 text-[13px] text-muted-foreground">
        Planejado <Duration minutes={plannedMinutes} /> · Livre <Duration minutes={availableMinutes} />
      </p>
      {blocks.length > 0 && (
        <ul className="flex flex-col gap-3">
          {/* Uma etapa aparece no máximo uma vez por período, mas pode ocupar dois períodos do mesmo dia: a "próxima" é
              comparada pelo objeto do bloco, e não pelo `stepId`. */}
          {blocks.map((block) => (
            <BlockCard key={block.stepId} block={block} isNext={block === nextBlock} />
          ))}
        </ul>
      )}
    </section>
  );
}
