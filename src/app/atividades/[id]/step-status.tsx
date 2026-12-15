import { useRef, useState, useTransition } from 'react';
import { settleAction } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import { STEP_STATUS_LABELS } from '@/lib/activities/labels';
import type { StepRecord } from '@/lib/activities/types';
import { concludeStep } from '../actions';
import { BUTTON_CLASS, ERROR_CLASS, FAILURE, LABEL_CLASS } from './review-shared';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).

/**
 * A situação da etapa gravada e, na aprovada ainda não concluída, o "Concluir etapa". Vale o que está gravado, não o
 * rascunho; os botões são `type="button"` porque ficam dentro do formulário do plano.
 */
export function StepStatus({ position, saved }: { position: number; saved: StepRecord }) {
  const [isAsking, setIsAsking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConcluding, startConcluding] = useTransition();
  const statusRef = useRef<HTMLParagraphElement>(null);
  const concludeRef = useRef<HTMLButtonElement>(null);
  const canConclude = saved.approvedAt !== null && saved.status !== 'concluida';
  const label = `Concluir etapa ${position}`;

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
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p ref={statusRef} tabIndex={-1} className={LABEL_CLASS}>
          {STEP_STATUS_LABELS[saved.status]}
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
            className={BUTTON_CLASS}
          >
            Concluir etapa
          </Button>
        )}
      </div>

      {canConclude && isAsking && (
        <div role="group" aria-label={label} className="flex flex-col gap-3 rounded-xl border border-border px-3 py-3">
          <p>{label}? Nenhum tempo é registrado e não dá para desfazer.</p>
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
              className={BUTTON_CLASS}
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
    </>
  );
}
