import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CONFIDENCE_LABELS } from '@/lib/activities/labels';
import type { StepRecord } from '@/lib/activities/types';
import { formatDuration } from '@/lib/availability/format';
import { cn } from '@/lib/utils';
import type { DraftStep } from './plan-draft';
import { BUTTON_CLASS, LABEL_CLASS } from './review-shared';
import { StepStatus } from './step-status';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const NO_ESTIMATE_HINT = 'Etapa sem estimativa: informe os minutos para poder aprová-la.';

function describeProgress({ actualMinutes, estimatedMinutes }: StepRecord): string {
  const done = `feito ${formatDuration(actualMinutes)}`;
  return estimatedMinutes === null ? done : `${done} de ${formatDuration(estimatedMinutes)}`;
}

interface StepFieldsProps {
  position: number;
  step: DraftStep;
  /** A etapa como está gravada; ausente nas novas. */
  saved: StepRecord | undefined;
  onChange: (changes: Partial<DraftStep>) => void;
  onRemove: () => void;
}

export function StepFields({ position, step, saved, onChange, onRemove }: StepFieldsProps) {
  // A mesma regra de `saveActivityPlan` (P14).
  const hasExecution = saved !== undefined && (saved.actualMinutes > 0 || saved.status !== 'pendente');
  const details = [
    saved?.confidence ? CONFIDENCE_LABELS[saved.confidence] : '',
    saved && saved.actualMinutes > 0 ? describeProgress(saved) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const titleId = `step-title-${step.key}`;
  const hintId = `step-hint-${step.key}`;
  const estimateHintId = `step-estimate-hint-${step.key}`;
  // Campo vazio = sem estimativa (`toPlanPayload`): sem os minutos a etapa não pode ser aprovada.
  const isMissingEstimate = step.minutes.trim() === '';

  return (
    <div
      role="group"
      aria-label={`Etapa ${position}`}
      className="flex flex-col gap-2 rounded-[14px] border border-border bg-card px-3.5 py-3"
    >
      <label htmlFor={titleId} className={LABEL_CLASS}>
        Etapa {position}
      </label>
      <Input
        id={titleId}
        value={step.title}
        // Só a etapa recém-adicionada não tem id: o cursor já vai para ela.
        autoFocus={step.id === null}
        onChange={(event) => onChange({ title: event.target.value })}
        className="h-12 text-base"
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2">
          <span className={LABEL_CLASS}>Minutos</span>
          <Input
            inputMode="numeric"
            value={step.minutes}
            onChange={(event) => onChange({ minutes: event.target.value })}
            aria-describedby={isMissingEstimate ? estimateHintId : undefined}
            className="h-11 w-20 text-base"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={step.approved}
            onChange={(event) => onChange({ approved: event.target.checked })}
            className="size-5 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
          />
          Aprovar
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={hasExecution}
          focusableWhenDisabled
          onClick={onRemove}
          aria-label={`Remover etapa ${position}`}
          aria-describedby={hasExecution ? hintId : undefined}
          className={cn(BUTTON_CLASS, 'ml-auto')}
        >
          Remover
        </Button>
      </div>
      {isMissingEstimate && (
        <p id={estimateHintId} className="text-[13px] text-muted-foreground">
          {NO_ESTIMATE_HINT}
        </p>
      )}
      {details !== '' && <p className="text-[13px] text-muted-foreground">{details}</p>}
      {hasExecution && (
        <p id={hintId} className="text-[13px] text-muted-foreground">
          {saved?.status === 'concluida'
            ? 'Etapa concluída não dá para remover.'
            : 'Com tempo registrado não dá para remover: desmarque "Aprovar" para tirar do cronograma.'}
        </p>
      )}
      {saved && <StepStatus position={position} saved={saved} />}
    </div>
  );
}
