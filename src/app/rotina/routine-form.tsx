'use client';

import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { PERIODS, STEP_MINUTES } from '@/lib/availability/constants';
import { formatDuration } from '@/lib/availability/format';
import {
  canStepDown,
  canStepUp,
  cellsToSlots,
  findCell,
  isDirty,
  isRoutineEmpty,
  slotsToCells,
  stepCell,
  togglePeak,
  weekdayAtPosition,
} from '@/lib/availability/grid';
import type { RoutineCells } from '@/lib/availability/grid';
import type { AvailabilitySlot, Period } from '@/lib/scheduler';
import { cn } from '@/lib/utils';
import { saveRoutine } from './actions';
import { settleSave } from './settleSave';

// Copy da maquete aprovada (https://claude.ai/artifact/MD2xshaMnzPknenb9SSxmh).
const DAY_NAMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
const PERIOD_NAMES: Record<Period, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
const TOAST_DURATION_MS = 2500;

/** Foco da maquete: contorno sólido de 2 px na cor `--ring`, no lugar do anel translúcido do `Button`. */
const FOCUS_CLASS =
  'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';
// Os botões que desabilitam usam `focusableWhenDisabled` (o foco não cai no `body`): sem o atributo `disabled`, o
// estilo vai em `data-[disabled]:`. Focado e desabilitado, só o sinal apaga, para o contorno continuar visível.
// Os `dark:` repetem fundo e borda porque as variantes do `Button` têm regras `dark:` (o app é sempre escuro) que
// vencem as classes sem esse prefixo.
const STEP_BUTTON_CLASS = cn(
  'size-11 rounded-xl bg-transparent text-[22px] leading-none hover:border-primary hover:bg-transparent dark:bg-transparent dark:hover:border-primary dark:hover:bg-transparent motion-reduce:transition-none max-[381px]:size-10 min-[1100px]:size-9 min-[1100px]:text-lg',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-35 data-[disabled]:focus-visible:text-foreground/35 data-[disabled]:focus-visible:opacity-100',
  FOCUS_CLASS,
);
const PEAK_BUTTON_CLASS = cn(
  'size-11 rounded-xl border-0 bg-transparent text-[22px] leading-none text-muted-foreground opacity-60 hover:bg-transparent hover:text-muted-foreground focus-visible:opacity-100 dark:hover:bg-transparent motion-reduce:transition-none max-[381px]:size-10 min-[1100px]:col-start-2 min-[1100px]:row-start-1 min-[1100px]:size-9 min-[1100px]:text-lg',
  FOCUS_CLASS,
);
const PEAK_ON_CLASS = 'bg-warning/15 text-warning opacity-100 hover:bg-warning/15 hover:text-warning dark:hover:bg-warning/15';
const SAVE_BUTTON_CLASS = cn(
  'h-14 w-full max-w-[480px] rounded-[14px] text-[17px] font-bold motion-reduce:transition-none',
  'data-[disabled]:pointer-events-none data-[disabled]:bg-card data-[disabled]:text-muted-foreground data-[disabled]:shadow-[inset_0_0_0_1px_var(--border)]',
  FOCUS_CLASS,
);

interface PeriodRowProps {
  dayName: string;
  period: Period;
  minutes: number;
  isPeak: boolean;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
  onTogglePeak: () => void;
}

function PeriodRow({
  dayName,
  period,
  minutes,
  isPeak,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
  onTogglePeak,
}: PeriodRowProps) {
  const periodName = PERIOD_NAMES[period];
  const where = `${periodName.toLowerCase()} de ${dayName.toLowerCase()}`;

  // Entre 640 e 720 px (2 colunas) e entre 1100 e 1212 px (7 colunas) o cartão é estreito para o espaçamento normal:
  // a linha aperta (alvos mantidos) e o valor nunca quebra nem encolhe abaixo do texto ("30 min").
  return (
    <div
      role="group"
      aria-label={`${periodName} de ${dayName.toLowerCase()}`}
      className="grid min-h-14 grid-cols-[64px_1fr_44px] items-center gap-2 border-t border-border max-[381px]:grid-cols-[56px_1fr_40px] max-[381px]:gap-1.5 min-[640px]:max-[720px]:grid-cols-[56px_1fr_44px] min-[640px]:max-[720px]:gap-1.5 min-[1100px]:min-h-0 min-[1100px]:grid-cols-[1fr_auto] min-[1100px]:gap-y-0.5 min-[1100px]:pb-2.5 min-[1100px]:pt-1.5"
    >
      <span className="text-sm text-muted-foreground">{periodName}</span>
      <div className="flex items-center justify-center gap-2.5 max-[381px]:gap-1.5 min-[640px]:max-[720px]:gap-0.5 min-[1100px]:col-span-2 min-[1100px]:row-start-2 min-[1100px]:max-[1212px]:gap-0.5 min-[1212px]:gap-1.5">
        <Button
          type="button"
          variant="outline"
          disabled={!canDecrease}
          focusableWhenDisabled
          onClick={onDecrease}
          aria-label={`Diminuir ${STEP_MINUTES} minutos (${where})`}
          className={STEP_BUTTON_CLASS}
        >
          −
        </Button>
        <span
          aria-live="polite"
          className={cn(
            'min-w-16 shrink-0 whitespace-nowrap text-center font-mono text-base tabular-nums max-[381px]:min-w-12 min-[640px]:max-[720px]:min-w-12 min-[1100px]:min-w-12 min-[1100px]:text-[15px]',
            minutes === 0 && 'text-muted-foreground',
          )}
        >
          {formatDuration(minutes)}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={!canIncrease}
          focusableWhenDisabled
          onClick={onIncrease}
          aria-label={`Aumentar ${STEP_MINUTES} minutos (${where})`}
          className={STEP_BUTTON_CLASS}
        >
          +
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        aria-pressed={isPeak}
        aria-label={`Marcar ${where} como pico`}
        onClick={onTogglePeak}
        className={cn(PEAK_BUTTON_CLASS, isPeak && PEAK_ON_CLASS)}
      >
        ★
      </Button>
    </div>
  );
}

export function RoutineForm({ initialSlots }: { initialSlots: AvailabilitySlot[] }) {
  const [cells, setCells] = useState<RoutineCells>(() => slotsToCells(initialSlots));
  const [saved, setSaved] = useState<RoutineCells>(cells);
  const [hasSaved, setHasSaved] = useState(() => !isRoutineEmpty(cells));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    if (!toastVisible) return;
    const timer = setTimeout(() => setToastVisible(false), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toastVisible]);

  const dirty = isDirty(cells, saved);

  /** Qualquer toque na grade limpa o erro e o toast (como na maquete). */
  function edit(update: (current: RoutineCells) => RoutineCells) {
    setCells(update);
    setErrorMessage(null);
    setToastVisible(false);
  }

  function handleSave() {
    const snapshot = cells;
    setErrorMessage(null);
    setToastVisible(false);
    startSaving(async () => {
      const result = await settleSave(() => saveRoutine(cellsToSlots(snapshot)));
      if (result.ok) {
        setSaved(snapshot);
        setHasSaved(true);
        setToastVisible(true);
      } else {
        setErrorMessage(result.message);
      }
    });
  }

  return (
    <>
      {/* `min-[640px]` e não `sm` (40rem): misturando unidades, o Tailwind emite o `sm` depois do `min-[1100px]`. */}
      <main
        className={cn(
          'mx-auto w-full max-w-[480px] px-4 pt-5 min-[640px]:max-w-[760px] min-[1100px]:max-w-[1280px]',
          // Folga para o fim da grade não ficar atrás do rodapé fixo; o alerta de erro (4 linhas a 320 px) pede mais.
          // No celular soma a barra de abas do AppNav (`--tabbar-h` + área segura), que fica abaixo do rodapé.
          errorMessage === null
            ? 'pb-[calc(200px+var(--tabbar-h)+env(safe-area-inset-bottom))] md:pb-[200px]'
            : 'pb-[calc(260px+var(--tabbar-h)+env(safe-area-inset-bottom))] md:pb-[calc(260px+env(safe-area-inset-bottom))]',
        )}
      >
        <h1 className="mb-1 text-[28px] font-bold text-balance">Rotina</h1>
        <p className="mb-1.5 text-muted-foreground">Quantas horas livres você tem em cada período?</p>
        {!hasSaved && (
          <p className="mb-1.5">Ainda não há nada salvo. Ajuste os períodos e toque em Salvar rotina.</p>
        )}
        <p className="mb-[18px] text-[13px] text-muted-foreground">
          <span aria-hidden="true" className="text-warning">
            ★
          </span>{' '}
          marca o período de pico. A marca fica guardada, mas só passa a valer na v2.
        </p>
        <div className="grid gap-3 min-[640px]:grid-cols-2 min-[1100px]:grid-cols-7 min-[1100px]:gap-2.5">
          {DAY_NAMES.map((dayName, position) => {
            const weekday = weekdayAtPosition(position);
            return (
              <section
                key={dayName}
                className="rounded-[14px] border border-border bg-card px-3.5 pb-1 pt-3 min-[1100px]:px-2.5 min-[1100px]:pt-2.5"
              >
                <h2 className="mb-1 text-[15px] font-bold">{dayName}</h2>
                {PERIODS.map((period) => {
                  const cell = findCell(cells, weekday, period);
                  return (
                    <PeriodRow
                      key={period}
                      dayName={dayName}
                      period={period}
                      minutes={cell.minutes}
                      isPeak={cell.isPeak}
                      canDecrease={canStepDown(cells, weekday, period)}
                      canIncrease={canStepUp(cells, weekday, period)}
                      onDecrease={() => edit((current) => stepCell(current, weekday, period, 'down'))}
                      onIncrease={() => edit((current) => stepCell(current, weekday, period, 'up'))}
                      onTogglePeak={() => edit((current) => togglePeak(current, weekday, period))}
                    />
                  );
                })}
              </section>
            );
          })}
        </div>
      </main>

      {/* Só a faixa transparente do degradê deixa tocar na grade. O bloco opaco segura o toque (inclusive o do Salvar
          desabilitado): senão ele alteraria um botão escondido atrás do rodapé, sem a pessoa ver. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-tabbar md:bottom-0">
        <div aria-hidden="true" className="h-6 bg-[linear-gradient(to_top,var(--background),rgb(12_13_18/0))]" />
        <div className="pointer-events-auto flex flex-col items-center gap-2 bg-background px-4 pb-3.5 md:pb-[calc(14px+env(safe-area-inset-bottom))]">
          {errorMessage !== null && (
            <div
              role="alert"
              className="w-full max-w-[480px] rounded-xl border border-destructive/45 bg-[color-mix(in_srgb,var(--destructive)_12%,var(--card))] px-3.5 py-3 text-sm text-red-300"
            >
              {errorMessage}
            </div>
          )}
          <div role="status" aria-live="polite" className="min-h-[34px]">
            {toastVisible && (
              <span className="inline-block rounded-full border border-success/35 bg-success/15 px-3.5 py-1.5 text-sm text-success">
                Rotina salva
              </span>
            )}
          </div>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!dirty || isSaving}
            focusableWhenDisabled
            className={SAVE_BUTTON_CLASS}
          >
            {!dirty && hasSaved ? 'Rotina salva' : 'Salvar rotina'}
          </Button>
        </div>
      </div>
    </>
  );
}
