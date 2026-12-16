import { useRef, useState, useTransition } from 'react';
import type { JSX } from 'react';
import { settleAction } from '@/app/settleAction';
import { Chip } from '@/components/chip';
import type { ChipTone } from '@/components/chip';
import { Duration } from '@/components/duration';
import { CheckIcon } from '@/components/icons';
import { ProgressBar } from '@/components/progress-bar';
import { Button } from '@/components/ui/button';
import { STEP_STATUS_LABELS } from '@/lib/activities/labels';
import type { StepRecord } from '@/lib/activities/types';
import { cn } from '@/lib/utils';
import { concludeStep } from '../actions';
import { BUTTON_CLASS, ERROR_CLASS, FAILURE, OUTLINE_BUTTON_CLASS } from './review-shared';

const STATUS_TONE: Record<StepRecord['status'], ChipTone> = {
  pendente: 'neutral',
  em_andamento: 'primary',
  concluida: 'ok',
};

interface StepStatusProps {
  position: number;
  saved: StepRecord;
  /** Onde a faixa fica na grade do cartão da etapa (no computador). */
  className?: string;
}

/**
 * A situação da etapa gravada, o tempo registrado e, na aprovada ainda não concluída, o "Concluir etapa". Vale o que
 * está gravado, não o rascunho; os botões são `type="button"` porque ficam dentro do formulário do plano.
 */
export function StepStatus({ position, saved, className }: StepStatusProps): JSX.Element {
  const [isAsking, setIsAsking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConcluding, startConcluding] = useTransition();
  const statusRef = useRef<HTMLParagraphElement>(null);
  const concludeRef = useRef<HTMLButtonElement>(null);
  const canConclude = saved.approvedAt !== null && saved.status !== 'concluida';
  const label = `Concluir etapa ${position}`;
  const { actualMinutes, estimatedMinutes } = saved;
  // Passou da estimativa e ainda não terminou: a barra e a frase ficam em âmbar. Uma etapa concluída com mais tempo que
  // o estimado já não pede atenção.
  const isOverEstimate = saved.status !== 'concluida' && estimatedMinutes !== null && actualMinutes > estimatedMinutes;

  function ask(next: boolean) {
    setIsAsking(next);
    setErrorMessage(null);
  }

  function cancel() {
    ask(false);
    concludeRef.current?.focus();
  }

  function conclude() {
    if (isConcluding) return;
    setErrorMessage(null);
    startConcluding(async () => {
      const result = await settleAction(() => concludeStep(saved.activityId, saved.id), FAILURE);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      ask(false);
      statusRef.current?.focus(); // os botões somem junto: o foco vai para a situação
    });
  }

  return (
    <div className={cn('mt-0.5 flex flex-col gap-2.5 border-t border-border pt-2.5', className)}>
      <div className="flex items-center justify-between gap-2.5">
        <p
          ref={statusRef}
          tabIndex={-1}
          className="w-fit rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          <Chip
            tone={STATUS_TONE[saved.status]}
            icon={saved.status === 'concluida' ? <CheckIcon size={14} /> : undefined}
          >
            {STEP_STATUS_LABELS[saved.status]}
          </Chip>
        </p>
        {canConclude && (
          <Button
            ref={concludeRef}
            type="button"
            variant="outline"
            disabled={isConcluding}
            focusableWhenDisabled
            onClick={() => ask(true)}
            aria-label={label}
            className={OUTLINE_BUTTON_CLASS}
          >
            Concluir etapa
          </Button>
        )}
      </div>

      {actualMinutes > 0 && (
        <div className="flex flex-col gap-2">
          {estimatedMinutes !== null && (
            <ProgressBar
              percent={Math.round((actualMinutes / estimatedMinutes) * 100)}
              tone={isOverEstimate ? 'warning' : 'default'}
            />
          )}
          <p className={cn('text-[13px]', isOverEstimate ? 'text-warning' : 'text-muted-foreground')}>
            feito <Duration minutes={actualMinutes} />
            {estimatedMinutes !== null && <> de <Duration minutes={estimatedMinutes} /></>}
            {isOverEstimate && ' · passou do estimado'}
          </p>
        </div>
      )}

      {canConclude && isAsking && (
        <div
          role="group"
          aria-label={label}
          className="flex flex-col gap-2.5 rounded-[12px] border border-[#3a3e50] p-3"
        >
          <p className="text-[15px]">{label}? Nenhum tempo é registrado e não dá para desfazer.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isConcluding}
              focusableWhenDisabled
              onClick={conclude}
              className={BUTTON_CLASS}
            >
              Confirmar
            </Button>
            {/* O foco começa no Cancelar: um Enter repetido não confirma sozinho. */}
            <Button
              type="button"
              variant="outline"
              autoFocus
              disabled={isConcluding}
              focusableWhenDisabled
              onClick={cancel}
              className={OUTLINE_BUTTON_CLASS}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {errorMessage !== null && (
        <p role="alert" className={ERROR_CLASS}>
          {errorMessage}
        </p>
      )}
    </div>
  );
}
