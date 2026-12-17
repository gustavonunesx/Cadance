import type { JSX } from 'react';
import { Duration } from '@/components/duration';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_STEP_MINUTES } from '@/lib/activities/constants';
import type { StepRecord } from '@/lib/activities/types';
import { cn } from '@/lib/utils';
import { ConfidenceIndicator } from './confidence';
import type { DraftStep } from './plan-draft';
import { BUTTON_CLASS, INPUT_CLASS, LABEL_CLASS } from './review-shared';
import { StepStatus } from './step-status';

const NO_ESTIMATE_HINT = 'Etapa sem estimativa: informe os minutos para poder aprová-la.';
const MIN_ECHO_MINUTES = 60;

// Celular: o cartão é uma coluna, na ordem em que a Tab passa pelos campos. A partir do `xl` (1280 px, onde a coluna das
// etapas tem ~860 px) vira uma linha em grade: número | título | minutos | aprovar | remover. As faixas de "Etapa N" e
// de minutos viram `contents` e seus filhos vão direto para a grade; entre 1024 e 1279 px as etapas seguem em coluna.
const CARD_CLASS = cn(
  'flex flex-col gap-1.5 rounded-[14px] border border-border bg-card px-3.5 pt-0.5 pb-3',
  'xl:grid xl:grid-cols-[28px_minmax(0,1fr)_auto_auto_auto] xl:items-start xl:gap-x-4 xl:gap-y-2 xl:px-4 xl:py-3.5',
);
/** No computador o número em círculo faz a vez do rótulo "Etapa N", que continua lá para o leitor de tela. */
const STEP_LABEL_CLASS = cn(LABEL_CLASS, 'xl:sr-only');
/** Dicas de baixo do cartão: no computador ocupam a largura toda menos a coluna do número. */
const HINT_CLASS = 'text-[13px] text-muted-foreground xl:col-span-4 xl:col-start-2';

/** O "= 1h30" ao lado do campo: só para uma estimativa válida de 60 minutos ou mais (abaixo disso já se lê bem). */
function minutesEcho(text: string): number | null {
  const minutes = Number(text);
  return Number.isInteger(minutes) && minutes >= MIN_ECHO_MINUTES && minutes <= MAX_STEP_MINUTES ? minutes : null;
}

interface StepFieldsProps {
  position: number;
  step: DraftStep;
  /** A etapa como está gravada; ausente nas novas. */
  saved: StepRecord | undefined;
  /**
   * A faixa de situação (Pendente, Em andamento, Concluída) só diz algo depois que o plano foi salvo: na proposta nunca
   * salva toda etapa está pendente e a faixa seria só repetição.
   */
  showStatus: boolean;
  onChange: (changes: Partial<DraftStep>) => void;
  onRemove: () => void;
}

export function StepFields({ position, step, saved, showStatus, onChange, onRemove }: StepFieldsProps): JSX.Element {
  // A mesma regra de `saveActivityPlan` (P14).
  const hasExecution = saved !== undefined && (saved.actualMinutes > 0 || saved.status !== 'pendente');
  const confidence = saved?.confidence ?? null;
  const titleId = `step-title-${step.key}`;
  const hintId = `step-hint-${step.key}`;
  const estimateHintId = `step-estimate-hint-${step.key}`;
  // Campo vazio = sem estimativa (`toPlanPayload`): sem os minutos a etapa não pode ser aprovada.
  const isMissingEstimate = step.minutes.trim() === '';
  const echo = minutesEcho(step.minutes);

  return (
    <div role="group" aria-label={`Etapa ${position}`} className={CARD_CLASS}>
      <span
        aria-hidden="true"
        className="mt-2.5 hidden size-7 items-center justify-center rounded-full border border-[#3a3e50] text-[13px] text-muted-foreground xl:col-start-1 xl:row-start-1 xl:flex"
      >
        {position}
      </span>

      <div className="flex min-h-11 items-center justify-between gap-2 xl:contents">
        <div className="flex flex-wrap items-center gap-x-2.5 xl:contents">
          <label htmlFor={titleId} className={STEP_LABEL_CLASS}>
            Etapa {position}
          </label>
          {confidence !== null && (
            <ConfidenceIndicator level={confidence} className="xl:col-start-2 xl:row-start-2" />
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          disabled={hasExecution}
          focusableWhenDisabled
          onClick={onRemove}
          aria-label={`Remover etapa ${position}`}
          aria-describedby={hasExecution ? hintId : undefined}
          className={cn(
            BUTTON_CLASS,
            'px-3 text-muted-foreground data-[disabled]:opacity-45 xl:col-start-5 xl:row-start-1',
          )}
        >
          Remover
        </Button>
      </div>

      <Input
        id={titleId}
        value={step.title}
        // Só a etapa recém-adicionada não tem id: o cursor já vai para ela.
        autoFocus={step.id === null}
        onChange={(event) => onChange({ title: event.target.value })}
        className={cn(INPUT_CLASS, 'xl:col-start-2 xl:row-start-1')}
      />

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 xl:contents">
        <div className="flex items-center gap-2 xl:col-start-3 xl:row-start-1">
          <label className="flex items-center gap-2">
            <span className={LABEL_CLASS}>Minutos</span>
            <Input
              inputMode="numeric"
              value={step.minutes}
              onChange={(event) => onChange({ minutes: event.target.value })}
              aria-describedby={isMissingEstimate ? estimateHintId : undefined}
              className={cn(INPUT_CLASS, 'h-11 w-[84px] text-center font-mono')}
            />
          </label>
          {echo !== null && (
            <>
              <span className="text-muted-foreground">=</span>
              <Duration minutes={echo} />
            </>
          )}
        </div>
        <label
          className={cn(
            'flex min-h-11 items-center gap-2 text-[15px] xl:col-start-4 xl:row-start-1',
            isMissingEstimate && 'text-muted-foreground',
          )}
        >
          <input
            type="checkbox"
            checked={step.approved}
            onChange={(event) => onChange({ approved: event.target.checked })}
            className="size-[22px] accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
          />
          Aprovar
        </label>
      </div>

      {isMissingEstimate && (
        <p id={estimateHintId} className={HINT_CLASS}>
          {NO_ESTIMATE_HINT}
        </p>
      )}
      {hasExecution && (
        <p id={hintId} className={HINT_CLASS}>
          {saved?.status === 'concluida'
            ? 'Etapa concluída não dá para remover.'
            : 'Com tempo registrado não dá para remover: desmarque “Aprovar” para tirar do cronograma.'}
        </p>
      )}
      {saved && showStatus && <StepStatus position={position} saved={saved} className="xl:col-span-4 xl:col-start-2" />}
    </div>
  );
}
