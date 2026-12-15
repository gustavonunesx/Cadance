'use client';

import { useRef, useState, useTransition } from 'react';
import type { JSX } from 'react';
import { settleAction } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_STEPS, PRIORITIES } from '@/lib/activities/constants';
import { CATEGORY_LABELS, PRIORITY_LABELS } from '@/lib/activities/labels';
import { activityPlanSchema } from '@/lib/activities/schema';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { cn } from '@/lib/utils';
import { savePlan } from '../actions';
import { editDraftStep, isDraftStale, toDraft, toPlanPayload } from './plan-draft';
import type { Draft, DraftStep } from './plan-draft';
import { BUTTON_CLASS, ERROR_CLASS, FAILURE, LABEL_CLASS } from './review-shared';
import { StatusSection } from './status-section';
import { StepFields } from './step-fields';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const NO_PROPOSAL_MESSAGE =
  'A IA não conseguiu propor etapas agora. Divida a atividade em etapas e estime cada uma, em minutos, para aprová-las.';

const GROUP_CLASS = 'flex flex-col gap-1.5';
/** `select` com o mesmo desenho e o mesmo foco do `Input`. */
const FIELD_CLASS =
  'w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';
const SUBMIT_CLASS =
  'h-auto min-h-14 w-full rounded-[14px] px-4 py-3 text-[17px] font-bold whitespace-normal data-[disabled]:pointer-events-none data-[disabled]:bg-card data-[disabled]:text-muted-foreground data-[disabled]:shadow-[inset_0_0_0_1px_var(--border)]';

function ActivityHeader({ activity }: { activity: ActivityWithSteps }) {
  const { title, category, clientLabel, description, aiJustification, planSavedAt, steps } = activity;
  // Só a proposta manual (P2) avisa. Justificativa nula sozinha não é falha da IA (`parseProposal` a grava quando a IA
  // propõe etapas e a deixa em branco), e depois de o dono salvar o plano o aviso já não tem o que dizer.
  const isManualProposal =
    aiJustification === null && planSavedAt === null && steps.every((step) => step.estimatedMinutes === null);
  return (
    <header className="mb-6">
      <h1 className="mb-1 text-[28px] font-bold break-words">{title}</h1>
      <p className="text-sm break-words text-muted-foreground">
        {CATEGORY_LABELS[category]}
        {clientLabel !== null && ` · Cliente: ${clientLabel}`}
      </p>
      {description !== null && <p className="mt-3 break-words whitespace-pre-line">{description}</p>}
      {isManualProposal && (
        <p className="mt-4 rounded-xl border border-warning/35 bg-warning/15 px-3.5 py-3 text-sm text-warning">
          {NO_PROPOSAL_MESSAGE}
        </p>
      )}
      {aiJustification !== null && (
        <section className="mt-4 rounded-[14px] border border-border bg-card px-3.5 py-3">
          <h2 className="mb-1 text-[15px] font-bold">Por que esta proposta</h2>
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{aiJustification}</p>
        </section>
      )}
    </header>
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
  if (isDraftStale(draft, activity.steps)) setDraft(toDraft(activity));

  const savedById = new Map(activity.steps.map((step) => [step.id, step]));

  function edit(update: (current: Draft) => Draft) {
    setDraft(update);
    setErrorMessage(null);
    setSavedMessage(null);
  }

  function changeStep(key: string, changes: Partial<DraftStep>) {
    edit((current) => editDraftStep(current, key, changes, activity.planSavedAt === null));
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

  function handleSave() {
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

  // Só ativar "Aprovar plano" salva: não há botão de envio, e um Enter (ou o "Ir" do teclado do celular) que ainda
  // envie o formulário não faz nada. Senão aprovaria tudo o que vem pré-marcado.
  // Os campos não têm `name` de propósito: um envio antes de o JavaScript carregar não leva o texto para a URL.
  return (
    <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-4">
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

      <Button type="button" onClick={handleSave} disabled={isSaving} focusableWhenDisabled className={SUBMIT_CLASS}>
        {isSaving ? 'Salvando…' : 'Aprovar plano'}
      </Button>
      <p role="status" className={savedMessage === null ? 'sr-only' : 'text-center text-sm text-success'}>
        {savedMessage}
      </p>
    </form>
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
