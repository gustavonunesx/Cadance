'use client';

import { useState } from 'react';
import type { JSX } from 'react';
import { Duration } from '@/components/duration';
import { CheckIcon } from '@/components/icons';
import type { TodayBlock } from '@/lib/planning';
import { cn } from '@/lib/utils';
import { BlockActions, useStopwatch } from './block-actions';
import { blockCardMode } from './block-mode';
import type { BlockCardMode } from './block-mode';
import { toSessionMinutes } from './record-draft';
import { RecordForm } from './record-form';
import { useSessionNotice } from './session-notice';

const NEUTRAL_CARD = 'border-border bg-card pt-3';

/**
 * O cartão muda com o estado: a próxima ganha borda índigo, o cronômetro correndo ganha fundo índigo. `group` é o espaço
 * entre o título e o grupo de botões: 14 px nos estados com destaque, 12 px nos demais.
 */
const MODE_CLASS: Record<BlockCardMode, { card: string; group: string }> = {
  rest: { card: NEUTRAL_CARD, group: 'mt-3' },
  next: { card: 'border-indigo-400/40 bg-card pt-3.5', group: 'mt-3.5' },
  running: { card: 'border-indigo-400/55 bg-primary/10 pt-3', group: 'mt-3.5' },
  paused: { card: NEUTRAL_CARD, group: 'mt-3.5' },
  recording: { card: NEUTRAL_CARD, group: 'mt-3' },
};

interface BlockCardProps {
  block: TodayBlock;
  /** A próxima etapa do dia leva o destaque e o "Iniciar" cheio. */
  isNext: boolean;
}

/** Um bloco do Hoje: título, atividade, duração, cronômetro e registro (SPEC-ATV §8, "Execução"). */
export function BlockCard({ block, isNext }: BlockCardProps): JSX.Element {
  const { source, stepId, stepTitle, activityTitle, minutes } = block;
  const stopwatch = useStopwatch();
  /** O registro aberto, com o que já vem preenchido; nulo = fechado. */
  const [record, setRecord] = useState<{ minutes: number; completed: boolean } | null>(null);
  /** Os minutos da última sessão registrada neste bloco; nulo = sem mensagem. */
  const [savedMinutes, setSavedMinutes] = useState<number | null>(null);
  /** Os botões voltam depois de um registro fechado: o foco volta para o primeiro. */
  const [hasClosedRecord, setHasClosedRecord] = useState(false);
  const showNotice = useSessionNotice();

  function openRecord(sessionMinutes: number, completed: boolean) {
    setSavedMinutes(null);
    showNotice(null);
    setRecord({ minutes: sessionMinutes, completed });
  }

  function closeRecord() {
    setRecord(null);
    setHasClosedRecord(true);
  }

  function handleSaved(sessionMinutes: number) {
    stopwatch.reset();
    closeRecord();
    // O bloco pode continuar igual depois de uma sessão parcial: sem aviso, a pessoa registraria de novo.
    setSavedMinutes(sessionMinutes);
  }

  /** A sessão já está no banco: este formulário não salva mais nada e o tempo do cronômetro já foi contado. */
  function handleAlreadyRecorded(message: string) {
    stopwatch.reset();
    closeRecord();
    showNotice(`“${stepTitle}”: ${message}`);
  }

  function toggleStopwatch() {
    setSavedMinutes(null);
    if (stopwatch.isRunning) stopwatch.pause();
    else stopwatch.start();
  }

  const mode = blockCardMode({
    isNext,
    isRecording: record !== null,
    isRunning: stopwatch.isRunning,
    isStarted: stopwatch.isStarted,
  });

  return (
    <li data-source={source} className={cn('rounded-[14px] border px-3.5 pb-3.5', MODE_CLASS[mode].card)}>
      {mode === 'next' && (
        <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-indigo-300">
          <span aria-hidden="true" className="size-2 rounded-full bg-indigo-400" />
          Próxima
        </p>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base leading-[1.3] font-bold break-words">{stepTitle}</h3>
          <p className="mt-0.5 text-sm break-words text-muted-foreground">{activityTitle}</p>
        </div>
        <Duration minutes={minutes} className="pt-px text-[15px]" />
      </div>
      <div role="group" aria-label={stepTitle} className={cn('flex flex-col gap-3.5', MODE_CLASS[mode].group)}>
        {/* Sempre no DOM (vazio, só para leitores de tela), para que o texto novo seja anunciado quando aparecer. */}
        <p role="status" className={savedMinutes === null ? 'sr-only' : 'flex items-center gap-2 text-sm text-success'}>
          {savedMinutes !== null && (
            <>
              <CheckIcon size={18} />
              <span>
                Sessão registrada: <Duration minutes={savedMinutes} />.
              </span>
            </>
          )}
        </p>
        {record === null ? (
          <BlockActions
            mode={mode}
            elapsedMs={stopwatch.elapsedMs}
            autoFocusFirst={hasClosedRecord}
            onToggle={toggleStopwatch}
            onConclude={() => openRecord(toSessionMinutes(stopwatch.pause()), true)}
            onStopHere={() => openRecord(toSessionMinutes(stopwatch.pause()), false)}
            onRegisterWithoutTimer={() => openRecord(minutes, false)}
          />
        ) : (
          <RecordForm
            stepId={stepId}
            initialMinutes={record.minutes}
            initialCompleted={record.completed}
            onCancel={closeRecord}
            onSaved={handleSaved}
            onAlreadyRecorded={handleAlreadyRecorded}
          />
        )}
      </div>
    </li>
  );
}
