'use client';

import { useRef, useState, useTransition } from 'react';
import type { JSX, SubmitEvent } from 'react';
import type { z } from 'zod';
import { ACTION_ERROR_MESSAGE, settleAction } from '@/app/settleAction';
import type { ActionResult } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_STEPS, PRIORITIES } from '@/lib/activities/constants';
import { ACTIVITY_STATUS_LABELS, CATEGORY_LABELS, CONFIDENCE_LABELS, PRIORITY_LABELS } from '@/lib/activities/labels';
import { activityPlanSchema } from '@/lib/activities/schema';
import type { ActivityStatus, ActivityWithSteps, StepRecord } from '@/lib/activities/types';
import { formatDuration } from '@/lib/availability/format';
import { cn } from '@/lib/utils';
import { changeActivityStatus, savePlan } from '../actions';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const NO_PROPOSAL_MESSAGE =
  'A IA não conseguiu propor etapas agora. Divida a atividade em etapas e estime cada uma, em minutos, para aprová-las.';
const ALL_DONE_MESSAGE = 'Todas as etapas foram concluídas. Quer concluir a atividade?';
const FAILURE: ActionResult = { ok: false, message: ACTION_ERROR_MESSAGE };

const GROUP_CLASS = 'flex flex-col gap-1.5';
const LABEL_CLASS = 'text-sm text-muted-foreground';
/** `select` com o mesmo desenho e o mesmo foco do `Input`. */
const FIELD_CLASS =
  'w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';
const ERROR_CLASS = 'rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-destructive';
// Os botões que desabilitam usam `focusableWhenDisabled` (o foco não cai no `body`): o estilo vai em `data-[disabled]:`.
const BUTTON_CLASS = 'h-11 rounded-xl px-4 data-[disabled]:pointer-events-none data-[disabled]:opacity-50';
const SUBMIT_CLASS =
  'h-auto min-h-14 w-full rounded-[14px] px-4 py-3 text-[17px] font-bold whitespace-normal data-[disabled]:pointer-events-none data-[disabled]:bg-card data-[disabled]:text-muted-foreground data-[disabled]:shadow-[inset_0_0_0_1px_var(--border)]';

export interface DraftStep {
  /** Chave da lista: o id da etapa, ou um provisório nas novas. */
  key: string;
  id: string | null;
  title: string;
  /** O texto do campo; vazio = sem estimativa. */
  minutes: string;
  approved: boolean;
}

export interface Draft {
  priority: ActivityWithSteps['priority'];
  /** '' = sem prazo. */
  deadline: string;
  /** Os ids com que o rascunho foi montado, inclusive os das etapas removidas depois (ver `saveActivityPlan`). */
  loadedStepIds: string[];
  steps: DraftStep[];
}

export function toDraft({ priority, deadline, steps }: ActivityWithSteps): Draft {
  // A14: numa proposta nova, quem tem estimativa já vem marcada. Depois vale o que está gravado, senão uma etapa
  // desmarcada voltaria para o cronograma no próximo salvamento.
  const isNewProposal = steps.every((step) => step.approvedAt === null && step.actualMinutes === 0);
  return {
    priority,
    deadline: deadline ?? '',
    loadedStepIds: steps.map((step) => step.id),
    steps: steps.map((step) => ({
      key: step.id,
      id: step.id,
      title: step.title,
      minutes: step.estimatedMinutes === null ? '' : String(step.estimatedMinutes),
      approved: isNewProposal ? step.estimatedMinutes !== null : step.approvedAt !== null,
    })),
  };
}

/** O que vai para a action, ainda por validar: texto que não é número vira `NaN`, que o schema recusa. */
export function toPlanPayload({ steps, ...draft }: Draft): z.input<typeof activityPlanSchema> {
  return {
    ...draft,
    steps: steps.map(({ id, title, minutes, approved }) => ({
      id,
      title,
      estimatedMinutes: minutes.trim() === '' ? null : Number(minutes),
      approved,
    })),
  };
}

/** P5: com todas as etapas aprovadas concluídas, a tela sugere concluir; quem conclui é o dono. */
export function shouldSuggestConclusion({ status, steps }: ActivityWithSteps): boolean {
  const approved = steps.filter((step) => step.approvedAt !== null);
  return status !== 'concluido' && approved.length > 0 && approved.every((step) => step.status === 'concluida');
}

function ActivityHeader({ activity }: { activity: ActivityWithSteps }) {
  const { title, category, clientLabel, description, aiJustification } = activity;
  return (
    <header className="mb-6">
      <h1 className="mb-1 text-[28px] font-bold break-words">{title}</h1>
      <p className="text-sm break-words text-muted-foreground">
        {CATEGORY_LABELS[category]}
        {clientLabel !== null && ` · Cliente: ${clientLabel}`}
      </p>
      {description !== null && <p className="mt-3 break-words whitespace-pre-line">{description}</p>}
      {aiJustification === null ? (
        <p className="mt-4 rounded-xl border border-warning/35 bg-warning/15 px-3.5 py-3 text-sm text-warning">
          {NO_PROPOSAL_MESSAGE}
        </p>
      ) : (
        <section className="mt-4 rounded-[14px] border border-border bg-card px-3.5 py-3">
          <h2 className="mb-1 text-[15px] font-bold">Por que esta proposta</h2>
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{aiJustification}</p>
        </section>
      )}
    </header>
  );
}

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

function StepFields({ position, step, saved, onChange, onRemove }: StepFieldsProps) {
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
      {details !== '' && <p className="text-[13px] text-muted-foreground">{details}</p>}
      {hasExecution && (
        <p id={hintId} className="text-[13px] text-muted-foreground">
          Com tempo registrado não dá para remover: desmarque &quot;Aprovar&quot; para tirar do cronograma.
        </p>
      )}
    </div>
  );
}

function PlanForm({ activity }: { activity: ActivityWithSteps }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(activity));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const newStepCount = useRef(0);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  // Depois de salvar, as etapas novas voltam do servidor com id. O rascunho é refeito a partir delas (com `id: null`
  // iriam como novas outra vez); só ele: o aviso de salvo e o foco ficam.
  if (draft.loadedStepIds.join('|') !== activity.steps.map((step) => step.id).join('|')) setDraft(toDraft(activity));

  const savedById = new Map(activity.steps.map((step) => [step.id, step]));

  function edit(update: (current: Draft) => Draft) {
    setDraft(update);
    setErrorMessage(null);
    setSavedMessage(null);
  }

  function changeStep(key: string, changes: Partial<DraftStep>) {
    edit((current) => ({
      ...current,
      steps: current.steps.map((step) => (step.key === key ? { ...step, ...changes } : step)),
    }));
  }

  function addStep() {
    newStepCount.current += 1;
    const added = { key: `new-${newStepCount.current}`, id: null, title: '', minutes: '', approved: true };
    edit((current) => ({ ...current, steps: [...current.steps, added] }));
  }

  function removeStep(key: string) {
    edit((current) => ({ ...current, steps: current.steps.filter((step) => step.key !== key) }));
    addButtonRef.current?.focus(); // o botão que tinha o foco some junto com a etapa
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const payload = toPlanPayload(draft);
    const parsed = activityPlanSchema.safeParse(payload);
    setSavedMessage(null);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0].message);
      return;
    }

    setErrorMessage(null);
    startSaving(async () => {
      const result = await settleAction(() => savePlan(activity.id, payload), FAILURE);
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      const approved = parsed.data.steps.filter((step) => step.approved).length;
      setSavedMessage(`Plano salvo. Etapas aprovadas: ${approved} de ${parsed.data.steps.length}.`);
    });
  }

  // Os campos não têm `name` de propósito: um envio antes de o JavaScript carregar não leva o texto para a URL.
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">Plano</h2>

      <div className={GROUP_CLASS}>
        <label htmlFor="plan-priority" className={LABEL_CLASS}>
          Prioridade
        </label>
        <select
          id="plan-priority"
          value={draft.priority}
          onChange={(event) => {
            const priority = PRIORITIES.find((item) => item === event.target.value);
            if (priority) edit((current) => ({ ...current, priority }));
          }}
          className={cn(FIELD_CLASS, 'h-12')}
        >
          {PRIORITIES.map((item) => (
            <option key={item} value={item}>
              {PRIORITY_LABELS[item]}
            </option>
          ))}
        </select>
      </div>

      <div className={GROUP_CLASS}>
        <label htmlFor="plan-deadline" className={LABEL_CLASS}>
          Prazo (opcional)
        </label>
        <Input
          id="plan-deadline"
          type="date"
          value={draft.deadline}
          onChange={(event) => {
            const deadline = event.target.value;
            edit((current) => ({ ...current, deadline }));
          }}
          className="h-12 text-base"
        />
      </div>

      <ol className="flex flex-col gap-3">
        {draft.steps.map((step, index) => (
          <li key={step.key}>
            <StepFields
              position={index + 1}
              step={step}
              saved={step.id === null ? undefined : savedById.get(step.id)}
              onChange={(changes) => changeStep(step.key, changes)}
              onRemove={() => removeStep(step.key)}
            />
          </li>
        ))}
      </ol>

      <Button
        ref={addButtonRef}
        type="button"
        variant="outline"
        disabled={draft.steps.length >= MAX_STEPS}
        focusableWhenDisabled
        onClick={addStep}
        className={BUTTON_CLASS}
      >
        Adicionar etapa
      </Button>

      {errorMessage !== null && (
        <p role="alert" className={ERROR_CLASS}>
          {errorMessage}
        </p>
      )}

      <Button type="submit" disabled={isSaving} focusableWhenDisabled className={SUBMIT_CLASS}>
        {isSaving ? 'Salvando…' : 'Aprovar plano'}
      </Button>
      <p role="status" className={savedMessage === null ? 'sr-only' : 'text-center text-sm text-success'}>
        {savedMessage}
      </p>
    </form>
  );
}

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

function StatusSection({ activity }: { activity: ActivityWithSteps }) {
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
    <section className="mt-10 flex flex-col gap-3">
      <h2 className="text-lg font-bold">Situação</h2>
      <p role="status" className="text-muted-foreground">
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
            className={BUTTON_CLASS}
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
    </section>
  );
}

/** A mesma tela para a primeira proposta e para toda mudança depois (SPEC-ATV §8). */
export function PlanReview({ activity }: { activity: ActivityWithSteps }): JSX.Element {
  return (
    <>
      <ActivityHeader activity={activity} />
      <PlanForm activity={activity} />
      <StatusSection activity={activity} />
    </>
  );
}
