import { useId, useRef, useState, useTransition } from 'react';
import type { JSX } from 'react';
import { settleAction } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { cn } from '@/lib/utils';
import { removeActivity } from '../actions';
import { describeDeletion } from './delete-warning';
import { BUTTON_CLASS, ERROR_CLASS, FAILURE, OUTLINE_BUTTON_CLASS } from './review-shared';

// COPY PROVISÓRIA — confirmar com o dono (P16).
const TRIGGER_LABEL = 'Excluir atividade';

// O texto é `red-300`: o `destructive` não passa em 4,5:1 sobre o cartão (ver `ERROR_CLASS`). No gatilho o `hover:`
// segura a cor, que a variante `outline` trocaria por `foreground`.
const TRIGGER_CLASS = cn(OUTLINE_BUTTON_CLASS, 'self-start text-red-300 hover:text-red-300');
const CONFIRM_CLASS = cn(BUTTON_CLASS, 'border-destructive/45 text-red-300');

/**
 * "Excluir atividade", em qualquer status. A confirmação diz o que se perde, e o foco começa no Cancelar. No sucesso a
 * action redireciona para a lista e a chamada não volta aqui.
 */
export function DeleteActivity({ activity }: { activity: ActivityWithSteps }): JSX.Element {
  const [isAsking, setIsAsking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, startDeleting] = useTransition();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const warningId = useId();

  /** Fecha a confirmação e devolve o foco ao botão que a abriu: o Cancelar, onde ele estava, sai da tela. */
  function cancel() {
    setIsAsking(false);
    setErrorMessage(null);
    triggerRef.current?.focus();
  }

  function confirmDeletion() {
    if (isDeleting) return;
    setErrorMessage(null);
    startDeleting(async () => {
      const result = await settleAction(() => removeActivity(activity.id), FAILURE);
      if (!result.ok) setErrorMessage(result.message);
    });
  }

  return (
    <div className="mt-3 flex flex-col gap-2.5">
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        disabled={isDeleting}
        focusableWhenDisabled
        onClick={() => setIsAsking(true)}
        className={TRIGGER_CLASS}
      >
        {TRIGGER_LABEL}
      </Button>

      {isAsking && (
        <div
          role="group"
          aria-label={TRIGGER_LABEL}
          className="flex flex-col gap-3 rounded-[14px] border border-border bg-card px-3.5 py-3"
        >
          <div className="flex flex-col gap-1.5">
            <p>{TRIGGER_LABEL}: tem certeza?</p>
            <p id={warningId} className="text-[15px]">
              {describeDeletion(activity.steps)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              focusableWhenDisabled
              aria-describedby={warningId}
              onClick={confirmDeletion}
              className={CONFIRM_CLASS}
            >
              Excluir
            </Button>
            {/* O foco começa no Cancelar: um Enter repetido não exclui sozinho. */}
            <Button
              type="button"
              variant="outline"
              autoFocus
              disabled={isDeleting}
              focusableWhenDisabled
              aria-describedby={warningId}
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
