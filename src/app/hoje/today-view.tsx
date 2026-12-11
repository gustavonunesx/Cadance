import Link from 'next/link';
import type { JSX } from 'react';
import { formatDuration } from '@/lib/availability/format';
import { APP_TIME_ZONE } from '@/lib/dates';
import type { TodayBlock, TodayPeriod } from '@/lib/planning';
import type { Period } from '@/lib/scheduler';
import { BlockActions } from './block-actions';
import { SessionNoticeArea } from './session-notice';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const PERIOD_LABELS: Record<Period, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };

const LONG_DATE = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: APP_TIME_ZONE,
});

/** Duração em JetBrains Mono. Zero vira "0 min": o "—" de `formatDuration` não cabe no meio da frase. */
function Duration({ minutes }: { minutes: number }): JSX.Element {
  return (
    <span className="font-mono whitespace-nowrap tabular-nums">{minutes === 0 ? '0 min' : formatDuration(minutes)}</span>
  );
}

function BlockItem({ block }: { block: TodayBlock }): JSX.Element {
  const { source, stepId, stepTitle, activityTitle, minutes } = block;
  return (
    <li data-source={source} className="rounded-[14px] border border-border bg-card px-3.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold break-words">{stepTitle}</p>
          <p className="mt-0.5 text-sm break-words text-muted-foreground">{activityTitle}</p>
        </div>
        <Duration minutes={minutes} />
      </div>
      <BlockActions stepId={stepId} stepTitle={stepTitle} blockMinutes={minutes} />
    </li>
  );
}

/** O cabeçalho mostra a folga do período: o dia nunca aparece cheio. */
function PeriodSection({ period, availableMinutes, plannedMinutes, blocks }: TodayPeriod): JSX.Element {
  return (
    <section>
      <h2 className="mb-2 text-sm text-muted-foreground">
        <span className="text-base font-bold text-foreground">{PERIOD_LABELS[period]}</span>
        {' · '}
        <Duration minutes={plannedMinutes} /> planejadas de <Duration minutes={availableMinutes} /> livres{' · '}
        {/* "folga 24 min" não se separa na quebra de linha das telas estreitas. */}
        <span className="whitespace-nowrap">
          folga <Duration minutes={availableMinutes - plannedMinutes} />
        </span>
      </h2>
      {blocks.length > 0 && (
        <ul className="flex flex-col gap-3">
          {/* Uma etapa aparece no máximo uma vez por período. */}
          {blocks.map((block) => (
            <BlockItem key={block.stepId} block={block} />
          ))}
        </ul>
      )}
    </section>
  );
}

interface TodayViewProps {
  now: Date;
  /** Só os períodos de hoje (`buildTodayPlan`). */
  periods: readonly TodayPeriod[];
  /** Há alguma hora livre em qualquer dia da semana. */
  hasRoutine: boolean;
}

export function TodayView({ now, periods, hasRoutine }: TodayViewProps): JSX.Element {
  const nothingPlanned = periods.every((item) => item.blocks.length === 0);

  return (
    <>
      <h1 className="text-[28px] font-bold">Hoje</h1>
      <p className="mb-5 text-muted-foreground first-letter:uppercase">{LONG_DATE.format(now)}</p>
      <SessionNoticeArea>
        {!hasRoutine ? (
          <p>
            Sua rotina está vazia. Cadastre seus horários livres na{' '}
            <Link
              href="/rotina"
              className="font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            >
              Rotina
            </Link>
            .
          </p>
        ) : (
          <>
            {nothingPlanned && <p className="mb-4">Nada planejado para hoje.</p>}
            <div className="flex flex-col gap-6">
              {periods.map((item) => (
                <PeriodSection key={item.period} {...item} />
              ))}
            </div>
          </>
        )}
      </SessionNoticeArea>
    </>
  );
}
