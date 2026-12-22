import { useRef, useState, useTransition } from 'react';
import type { JSX } from 'react';
import { settleAction } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import { ACTIVITY_STATUS_LABELS } from '@/lib/activities/labels';
import type { ActivityStatus, ActivityWithSteps } from '@/lib/activities/types';
import { changeActivityStatus } from '../actions';
import { DeleteActivity } from './delete-activity';
import { shouldSuggestConclusion } from './plan-draft';
import { BUTTON_CLASS, ERROR_CLASS, FAILURE, OUTLINE_BUTTON_CLASS } from './review-shared';

const ALL_DONE_MESSAGE = 'Todas as etapas foram concluídas. Quer concluir a atividade?';

interface StatusAction {
  target: ActivityStatus;
  label: string;
}

const RESUME: StatusAction = { target: 'ativo', label: 'Retomar' };
const PAUSE: StatusAction = { target: 'pausado', label: 'Pausar atividade' };
const CONCLUDE: StatusAction = { target: 'concluido', label: 'Concluir atividade' };
const STATUS_ACTIONS: Record<ActivityStatus, readonly StatusAction[]> = {
  ativo: [PAUSE, CONCLUDE],
  pausado: [RESUME, CONCLUDE],
  concluido: [RESUME],
};

export function StatusSection({ activity }: { activity: ActivityWithSteps }): JSX.Element {
  const [asking, setAsking] = useState<StatusAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isChanging, startChanging] = useTransition();
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  function ask(action: StatusAction | null) {
    setAsking(action);
    setErrorMessage(null);
  }

  /** Fecha a confirmação e devolve o foco, que estava num botão dela. */
  function close() {
    ask(null);
    firstButtonRef.current?.focus();
  }

  function apply(target: ActivityStatus) {
    if (isChanging) return;
    setErrorMessage(null);
    startChanging(async () => {
      const result = await settleAction(() => changeActivityStatus(activity.id, target), FAILURE);
      if (result.ok) close();
      else setErrorMessage(result.message);
    });
  }

  return (
    <section className="mt-8 flex flex-col gap-2.5">
      <h2 className="text-lg leading-[1.2] font-bold">Situação</h2>
      <p role="status" className="text-[15px] text-muted-foreground">
        Atividade {ACTIVITY_STATUS_LABELS[activity.status].toLowerCase()}.
      </p>
      {shouldSuggestConclusion(activity) && <p>{ALL_DONE_MESSAGE}</p>}
      <div className="flex flex-wrap gap-2">
        {STATUS_ACTIONS[activity.status].map((action, index) => (
          // A chave é a posição: "Pausar" e "Retomar" são o mesmo botão, e o foco continua nele.
          <Button
            key={index}
            ref={index === 0 ? firstButtonRef : undefined}
            type="button"
            variant="outline"
            disabled={isChanging}
            focusableWhenDisabled
            onClick={() => ask(action)}
            className={OUTLINE_BUTTON_CLASS}
          >
            {action.label}
          </Button>
        ))}
      </div>

      {asking !== null && (
        <div
          key={asking.target}
          role="group"
          aria-label={asking.label}
          className="flex flex-col gap-3 rounded-[14px] border border-border bg-card px-3.5 py-3"
        >
          <p>{asking.label}: tem certeza?</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isChanging}
              focusableWhenDisabled
              onClick={() => apply(asking.target)}
              className={BUTTON_CLASS}
            >
              Confirmar
            </Button>
            {/* O foco começa no Cancelar: um Enter repetido não confirma sozinho. */}
            <Button
              type="button"
              variant="outline"
              autoFocus
              disabled={isChanging}
              focusableWhenDisabled
              onClick={close}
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

      <DeleteActivity activity={activity} />
    </section>
  );
}
