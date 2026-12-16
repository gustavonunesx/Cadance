import type { JSX } from 'react';
import { APP_TIME_ZONE } from '@/lib/dates';
import type { RiskAlert, TodayPeriod } from '@/lib/planning';
import { AlertsPanel } from './alerts-panel';
import { findNextBlock, summarizeDay } from './day-summary';
import { DaySummaryCard } from './day-summary-card';
import { EmptyRoutineCard, NothingPlannedCard } from './empty-states';
import { PeriodSection } from './period-section';
import { SessionNoticeArea } from './session-notice';

const LONG_DATE = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: APP_TIME_ZONE,
});

/** O dia depois dos alertas: o resumo da folga e os períodos, ou o convite de quem não tem nada planejado. */
function DayPlan({ periods }: { periods: readonly TodayPeriod[] }): JSX.Element {
  const nothingPlanned = periods.every((item) => item.blocks.length === 0);
  const nextBlock = findNextBlock(periods);

  return (
    <div className="flex flex-col gap-6">
      <DaySummaryCard summary={summarizeDay(periods)} />
      {nothingPlanned ? (
        <NothingPlannedCard />
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-6">
          {periods.map((item) => (
            <PeriodSection key={item.period} {...item} nextBlock={nextBlock} />
          ))}
        </div>
      )}
    </div>
  );
}

interface TodayViewProps {
  now: Date;
  /** Só os períodos de hoje (`buildTodayPlan`). */
  periods: readonly TodayPeriod[];
  /** Há alguma hora livre em qualquer dia da semana. */
  hasRoutine: boolean;
  /** Na ordem de `checkForRisks`: a inviabilidade vem primeiro. */
  alerts: readonly RiskAlert[];
}

/** Título, aviso de sessão, alertas e plano do dia, nessa ordem: os alertas ficam acima de todo o plano. */
export function TodayView({ now, periods, hasRoutine, alerts }: TodayViewProps): JSX.Element {
  return (
    <>
      <header className="mb-4 lg:mb-6">
        <h1 className="text-[28px] leading-[1.15] font-bold text-balance lg:text-[32px]">Hoje</h1>
        <p className="mt-1 text-muted-foreground first-letter:uppercase">{LONG_DATE.format(now)}</p>
      </header>
      <SessionNoticeArea>
        <AlertsPanel alerts={alerts} />
        {hasRoutine ? <DayPlan periods={periods} /> : <EmptyRoutineCard />}
      </SessionNoticeArea>
    </>
  );
}
