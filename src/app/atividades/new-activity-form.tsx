'use client';

import { useState, useTransition } from 'react';
import type { JSX, SubmitEvent } from 'react';
import { ACTION_ERROR_MESSAGE, settleAction } from '@/app/settleAction';
import type { ActionResult } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CATEGORIES } from '@/lib/activities/constants';
import { CATEGORY_LABELS } from '@/lib/activities/labels';
import { newActivitySchema } from '@/lib/activities/schema';
import type { NewActivity } from '@/lib/activities/schema';
import { cn } from '@/lib/utils';
import { createActivity } from './actions';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const SUBMIT_LABEL = 'Criar e pedir proposta';
// Sem prometer um limite: o pior caso é de uns 3 minutos (45 s por tentativa, com as novas tentativas).
const WAITING_LABEL =
  'Gerando a proposta da IA… costuma levar alguns segundos e, às vezes, mais de um minuto. Não feche esta tela.';

const GROUP_CLASS = 'flex flex-col gap-1.5';
const LABEL_CLASS = 'text-sm text-muted-foreground';
/** `select` e `textarea` com o mesmo desenho e o mesmo foco do `Input`. */
const FIELD_CLASS =
  'w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';

export function NewActivityForm(): JSX.Element {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<NewActivity['category']>(CATEGORIES[0]);
  const [clientLabel, setClientLabel] = useState('');
  const [deadline, setDeadline] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startCreating] = useTransition();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    // O nome do cliente escondido (outra categoria) não pode barrar o envio.
    const payload = { title, description, category, deadline, clientLabel: category === 'cliente' ? clientLabel : '' };
    const parsed = newActivitySchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0].message);
      return;
    }

    setErrorMessage(null);
    startCreating(async () => {
      const failure: ActionResult = { ok: false, message: ACTION_ERROR_MESSAGE };
      const result = await settleAction(() => createActivity(payload), failure);
      // No sucesso a action redireciona e a chamada não volta aqui.
      if (!result.ok) setErrorMessage(result.message);
    });
  }

  // Os campos não têm `name` de propósito: um envio antes de o JavaScript carregar não leva o texto para a URL.
  return (
    <form onSubmit={handleSubmit} onChange={() => setErrorMessage(null)} className="flex flex-col gap-4">
      <div className={GROUP_CLASS}>
        <label htmlFor="activity-title" className={LABEL_CLASS}>
          Título
        </label>
        <Input
          id="activity-title"
          aria-required="true"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="h-12 text-base"
        />
      </div>

      <div className={GROUP_CLASS}>
        <label htmlFor="activity-description" className={LABEL_CLASS}>
          Descrição (opcional)
        </label>
        <textarea
          id="activity-description"
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={cn(FIELD_CLASS, 'py-2')}
        />
      </div>

      <div className={GROUP_CLASS}>
        <label htmlFor="activity-category" className={LABEL_CLASS}>
          Categoria
        </label>
        <select
          id="activity-category"
          value={category}
          onChange={(event) => setCategory(CATEGORIES.find((item) => item === event.target.value) ?? category)}
          className={cn(FIELD_CLASS, 'h-12')}
        >
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {CATEGORY_LABELS[item]}
            </option>
          ))}
        </select>
      </div>

      {category === 'cliente' && (
        <div className={GROUP_CLASS}>
          <label htmlFor="activity-client" className={LABEL_CLASS}>
            Cliente (opcional)
          </label>
          <Input
            id="activity-client"
            value={clientLabel}
            onChange={(event) => setClientLabel(event.target.value)}
            className="h-12 text-base"
          />
        </div>
      )}

      <div className={GROUP_CLASS}>
        <label htmlFor="activity-deadline" className={LABEL_CLASS}>
          Prazo (opcional)
        </label>
        <Input
          id="activity-deadline"
          type="date"
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
          className="h-12 text-base"
        />
      </div>

      {errorMessage !== null && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      )}

      {/* `focusableWhenDisabled`: enquanto espera, o foco não cai no `body`. */}
      <Button
        type="submit"
        disabled={isPending}
        focusableWhenDisabled
        className="h-auto min-h-14 w-full rounded-[14px] px-4 py-3 text-[17px] font-bold whitespace-normal data-[disabled]:pointer-events-none data-[disabled]:bg-card data-[disabled]:text-muted-foreground data-[disabled]:shadow-[inset_0_0_0_1px_var(--border)]"
      >
        {isPending ? WAITING_LABEL : SUBMIT_LABEL}
      </Button>
      <p role="status" className="sr-only">
        {isPending ? WAITING_LABEL : ''}
      </p>
    </form>
  );
}
