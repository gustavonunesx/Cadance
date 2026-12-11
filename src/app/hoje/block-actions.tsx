'use client';

import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import { Button } from '@/components/ui/button';
import { formatDuration } from '@/lib/availability/format';
import { formatClock, toSessionMinutes } from './record-draft';
import { BUTTON_CLASS, RecordForm } from './record-form';
import { useSessionNotice } from './session-notice';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16). O desenho do cronômetro também é provisório
// (SPEC-ATV §4).
const TICK_MS = 500;

/** Cronômetro só no estado da tela: recarregar a página o perde (SPEC-ATV §3). */
function useStopwatch() {
  const [timer, setTimer] = useState<{ bankedMs: number; runningSince: number | null }>({
    bankedMs: 0,
    runningSince: null,
  });
  const [now, setNow] = useState(0);
  const isRunning = timer.runningSince !== null;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, [isRunning]);

  // Pelo relógio, e não contando os ticks: com a aba em segundo plano o intervalo atrasa.
  function totalUntil(instant: number): number {
    return timer.bankedMs + (timer.runningSince === null ? 0 : Math.max(0, instant - timer.runningSince));
  }

  return {
    elapsedMs: totalUntil(now),
    isRunning,
    isStarted: isRunning || timer.bankedMs > 0,
    start(): void {
      const startedAt = Date.now();
      setNow(startedAt);
      setTimer({ bankedMs: timer.bankedMs, runningSince: startedAt });
    },
    /** Para e devolve o tempo total até agora. */
    pause(): number {
      const bankedMs = totalUntil(Date.now());
      setTimer({ bankedMs, runningSince: null });
      return bankedMs;
    },
    reset(): void {
      setTimer({ bankedMs: 0, runningSince: null });
    },
  };
}

interface BlockActionsProps {
  stepId: string;
  stepTitle: string;
  /** Os minutos do bloco de hoje: o ponto de partida de quem não usou o cronômetro. */
  blockMinutes: number;
}

/** Cronômetro e registro de um bloco do Hoje (SPEC-ATV §8, "Execução"). */
export function BlockActions({ stepId, stepTitle, blockMinutes }: BlockActionsProps): JSX.Element {
  const stopwatch = useStopwatch();
  /** O registro aberto, com o que já vem preenchido; nulo = fechado. */
  const [record, setRecord] = useState<{ minutes: number; completed: boolean } | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  /** Os botões voltam depois de um registro fechado: o foco volta para o primeiro. */
  const [hasClosedRecord, setHasClosedRecord] = useState(false);
  const showNotice = useSessionNotice();

  function openRecord(minutes: number, completed: boolean) {
    setSavedMessage(null);
    showNotice(null);
    setRecord({ minutes, completed });
  }

  function closeRecord() {
    setRecord(null);
    setHasClosedRecord(true);
  }

  function handleSaved(sessionMinutes: number) {
    stopwatch.reset();
    closeRecord();
    // O bloco pode continuar igual depois de uma sessão parcial: sem aviso, a pessoa registraria de novo.
    setSavedMessage(`Sessão registrada: ${formatDuration(sessionMinutes)}.`);
  }

  /** A sessão já está no banco: este formulário não salva mais nada e o tempo do cronômetro já foi contado. */
  function handleAlreadyRecorded(message: string) {
    stopwatch.reset();
    closeRecord();
    showNotice(`“${stepTitle}”: ${message}`);
  }

  return (
    <div role="group" aria-label={stepTitle} className="mt-3 flex flex-col gap-3">
      {record === null ? (
        <>
          {stopwatch.isStarted && (
            <p role="timer" className="font-mono text-2xl tabular-nums">
              {formatClock(stopwatch.elapsedMs)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {/* Iniciar, Pausar e Retomar são o mesmo botão: o foco continua nele. */}
            <Button
              type="button"
              autoFocus={hasClosedRecord}
              onClick={() => {
                setSavedMessage(null);
                if (stopwatch.isRunning) stopwatch.pause();
                else stopwatch.start();
              }}
              className={BUTTON_CLASS}
            >
              {stopwatch.isRunning ? 'Pausar' : stopwatch.isStarted ? 'Retomar' : 'Iniciar'}
            </Button>
            {stopwatch.isStarted ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openRecord(toSessionMinutes(stopwatch.pause()), true)}
                  className={BUTTON_CLASS}
                >
                  Concluí
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openRecord(toSessionMinutes(stopwatch.pause()), false)}
                  className={BUTTON_CLASS}
                >
                  Parar aqui
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => openRecord(blockMinutes, false)}
                className={BUTTON_CLASS}
              >
                Registrar sem cronômetro
              </Button>
            )}
          </div>
        </>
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
      <p role="status" className={savedMessage === null ? 'sr-only' : 'text-sm text-success'}>
        {savedMessage}
      </p>
    </div>
  );
}
