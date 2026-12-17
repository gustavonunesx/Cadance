'use client';

import { useRef, useState, useTransition } from 'react';
import type { JSX } from 'react';
import { settleAction } from '@/app/settleAction';
import { PlusIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { MAX_STEPS } from '@/lib/activities/constants';
import { activityPlanSchema } from '@/lib/activities/schema';
import type { ActivityWithSteps } from '@/lib/activities/types';
import { cn } from '@/lib/utils';
import { savePlan } from '../actions';
import { ActivityHeader } from './activity-header';
import { ApproveBar } from './approve-bar';
import { editDraftStep, isDraftStale, summarizeDraft, toDraft, toPlanPayload } from './plan-draft';
import type { Draft, DraftStep } from './plan-draft';
import { PlanFields } from './plan-fields';
import { ProgressCard } from './progress-card';
import { FAILURE, OUTLINE_BUTTON_CLASS } from './review-shared';
import { StatusSection } from './status-section';
import { StepFields } from './step-fields';

/**
 * A mesma tela para a primeira proposta e para toda mudança depois (SPEC-ATV §8).
 *
 * Um só `<form>` leva tudo, e a ordem do DOM é a ordem visual do celular (cabeçalho, campos, etapas, "Adicionar etapa",
 * situação, ação fixa): é por ela que a Tab anda. No computador (`lg`) uma grade de duas colunas reposiciona os três
 * blocos filhos: cabeçalho e campos à esquerda, as etapas à direita (ocupando as duas linhas) e "Aprovar plano" sob os
 * campos, à esquerda.
 */
export function PlanReview({ activity }: { activity: ActivityWithSteps }): JSX.Element {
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

  // O rodapé fixo do celular cresce com o aviso de erro ou de salvo; o fim da página ganha folga para a situação não
  // ficar atrás dele.
  const hasMessage = errorMessage !== null || savedMessage !== null;

  // Só ativar "Aprovar plano" salva: não há botão de envio, e um Enter (ou o "Ir" do teclado do celular) que ainda
  // envie o formulário não faz nada. Senão aprovaria tudo o que vem pré-marcado.
  // Os campos não têm `name` de propósito: um envio antes de o JavaScript carregar não leva o texto para a URL.
  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      className={cn(
        'lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8',
        hasMessage && 'max-lg:pb-28',
      )}
    >
      <div className="lg:col-start-1 lg:row-start-1 lg:min-w-0">
        <ActivityHeader activity={activity} />
        <ProgressCard activity={activity} />
        <h2 className="mt-7 mb-3 text-lg leading-[1.2] font-bold lg:hidden">Plano</h2>
        <PlanFields
          priority={draft.priority}
          deadline={draft.deadline}
          onPriorityChange={(priority) => edit((current) => ({ ...current, priority }))}
          onDeadlineChange={(deadline) => edit((current) => ({ ...current, deadline }))}
        />
      </div>

      <div className="mt-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:min-w-0">
        {/* Só o computador mostra "Etapas"; no celular o título é lido pelo leitor de tela e a lista segue "Plano". */}
        <h2 className="mb-3 text-lg leading-[1.2] font-bold max-lg:sr-only">Etapas</h2>
        <ol className="flex flex-col gap-3">
          {draft.steps.map((step, index) => (
            <li key={step.key}>
              <StepFields
                position={index + 1}
                step={step}
                saved={step.id === null ? undefined : savedById.get(step.id)}
                showStatus={activity.planSavedAt !== null}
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
          className={cn(OUTLINE_BUTTON_CLASS, 'mt-3 w-full gap-2 border-dashed')}
        >
          {/* O `Button` fixa em 16 px o svg sem classe `size-*`; a maquete usa 18 px. */}
          <PlusIcon size={18} className="size-[18px]" />
          Adicionar etapa
        </Button>

        <StatusSection activity={activity} />
      </div>

      <ApproveBar
        summary={summarizeDraft(draft)}
        isSaving={isSaving}
        errorMessage={errorMessage}
        savedMessage={savedMessage}
        onSave={handleSave}
        className="lg:col-start-1 lg:row-start-2"
      />
    </form>
  );
}
