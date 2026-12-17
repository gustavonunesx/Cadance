'use client';

import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BlockCardMode } from './block-mode';
import { OUTLINE_BUTTON_CLASS, PRIMARY_BUTTON_CLASS } from './control-styles';
import { formatClock } from './record-draft';

const TICK_MS = 500;

/** Cronômetro só no estado da tela: recarregar a página o perde (SPEC-ATV §3). */
export function useStopwatch() {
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

// A PRD pede o "Iniciar" bem grande e que nada mais dispute a atenção: só a próxima etapa leva o botão cheio; nas demais
// ele é contornado em índigo.
const START_BIG_CLASS = cn(PRIMARY_BUTTON_CLASS, 'h-14 w-full rounded-[14px] text-[17px]');
const START_QUIET_CLASS = cn(OUTLINE_BUTTON_CLASS, 'border-indigo-400/55 text-indigo-200 dark:border-indigo-400/55');

interface ToggleLook {
  label: string;
  variant: 'default' | 'outline';
  className: string;
}

/** Iniciar, Pausar e Retomar são o mesmo botão (o foco continua nele): o estado só muda o rótulo e o visual. */
function toggleLook(mode: BlockCardMode): ToggleLook {
  switch (mode) {
    case 'running':
      return { label: 'Pausar', variant: 'default', className: PRIMARY_BUTTON_CLASS };
    case 'paused':
      return { label: 'Retomar', variant: 'default', className: PRIMARY_BUTTON_CLASS };
    case 'next':
      return { label: 'Iniciar', variant: 'default', className: START_BIG_CLASS };
    // 'recording' não chega aqui (com o registro aberto os botões somem), mas fica explícito: um modo novo não compila sem look.
    case 'rest':
    case 'recording':
      return { label: 'Iniciar', variant: 'outline', className: START_QUIET_CLASS };
  }
}

interface BlockActionsProps {
  /** O estado do cartão (`blockCardMode`): decide o rótulo e o visual do primeiro botão e quais botões aparecem. */
  mode: BlockCardMode;
  elapsedMs: number;
  /** Os botões voltam depois de um registro fechado: o foco volta para o primeiro. */
  autoFocusFirst: boolean;
  /** Iniciar, Pausar ou Retomar. */
  onToggle: () => void;
  onConclude: () => void;
  onStopHere: () => void;
  onRegisterWithoutTimer: () => void;
}

/** O cronômetro (tempo e botões) de um bloco do Hoje; o estado fica em `BlockCard`. */
export function BlockActions({
  mode,
  elapsedMs,
  autoFocusFirst,
  onToggle,
  onConclude,
  onStopHere,
  onRegisterWithoutTimer,
}: BlockActionsProps): JSX.Element {
  const isStarted = mode === 'running' || mode === 'paused';
  const isBig = mode === 'next';
  const { label, variant, className } = toggleLook(mode);

  return (
    <>
      {isStarted && (
        <p role="timer" aria-label="Tempo desta sessão" className="font-mono text-4xl leading-none tabular-nums">
          {formatClock(elapsedMs)}
        </p>
      )}
      <div className={cn('flex gap-2', isBig ? 'flex-col' : 'flex-wrap')}>
        <Button type="button" variant={variant} autoFocus={autoFocusFirst} onClick={onToggle} className={className}>
          {label}
        </Button>
        {isStarted ? (
          <>
            <Button type="button" variant="outline" onClick={onConclude} className={OUTLINE_BUTTON_CLASS}>
              Concluí
            </Button>
            <Button type="button" variant="outline" onClick={onStopHere} className={OUTLINE_BUTTON_CLASS}>
              Parar aqui
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={onRegisterWithoutTimer}
            className={cn(OUTLINE_BUTTON_CLASS, isBig && 'w-full')}
          >
            Registrar sem cronômetro
          </Button>
        )}
      </div>
    </>
  );
}
