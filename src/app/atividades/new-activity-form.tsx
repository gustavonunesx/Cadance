'use client';

import { useRef, useState, useTransition } from 'react';
import type { JSX, SubmitEvent } from 'react';
import { ACTION_ERROR_MESSAGE, settleAction } from '@/app/settleAction';
import type { ActionResult } from '@/app/settleAction';
import { CheckIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CATEGORIES } from '@/lib/activities/constants';
import { CATEGORY_LABELS } from '@/lib/activities/labels';
import { newActivitySchema } from '@/lib/activities/schema';
import type { NewActivity } from '@/lib/activities/schema';
import { cn } from '@/lib/utils';
import { createActivity } from './actions';

const SUBMIT_LABEL = 'Criar e pedir proposta';
const PENDING_LABEL = 'Gerando proposta…';
const WAITING_TITLE = 'Gerando a proposta da IA…';
// Sem prometer um limite: o pior caso é de uns 3 minutos (45 s por tentativa, com as novas tentativas).
const WAITING_NOTE = 'Costuma levar alguns segundos e, às vezes, mais de um minuto. Não feche esta tela.';

const GROUP_CLASS = 'flex flex-col gap-1.5';
const LABEL_CLASS = 'text-sm text-muted-foreground';
/**
 * Campos da maquete: fundo do app (não o do cartão), borda `#5f6678`, cantos de 10 px e 16 px de texto em qualquer
 * largura. O `Input` traz regras `dark:` e `disabled:` próprias (o app é sempre escuro): por isso o fundo se repete com
 * esses prefixos, e a meia opacidade do formulário esperando fica só no `fieldset` (senão o campo apagaria duas vezes).
 */
const FIELD_CLASS =
  'rounded-[10px] border-[#5f6678] bg-background px-3 text-base md:text-base dark:bg-background dark:disabled:bg-background disabled:opacity-100';
const INPUT_CLASS = cn('h-12', FIELD_CLASS);
/** `textarea` com o mesmo desenho e o mesmo foco do `Input`. */
const TEXTAREA_CLASS = cn(
  'w-full min-w-0 resize-none border py-2.5 leading-[1.4] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
  FIELD_CLASS,
);
/** Pílula de categoria: o rádio (`peer`) vem antes do rótulo, que se pinta pelo estado dele e leva o contorno do foco. */
const PILL_CLASS = cn(
  'flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[#3a3e50] px-4 text-[15px]',
  'peer-checked:border-primary peer-checked:bg-primary peer-checked:font-bold peer-checked:text-white',
  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-focus-visible:outline-solid',
);
const SUBMIT_CLASS = cn(
  'h-14 w-full rounded-[14px] text-[17px] font-bold motion-reduce:transition-none',
  'data-[disabled]:pointer-events-none data-[disabled]:bg-card data-[disabled]:text-muted-foreground data-[disabled]:shadow-[inset_0_0_0_1px_var(--border)]',
  'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
);

export function NewActivityForm(): JSX.Element {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<NewActivity['category']>(CATEGORIES[0]);
  const [clientLabel, setClientLabel] = useState('');
  const [deadline, setDeadline] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startCreating] = useTransition();
  const submitRef = useRef<HTMLButtonElement>(null);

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
    // Quem deu Enter num campo estava com o foco nele, e o `fieldset` desabilitado o tiraria dali (foco no `body`).
    submitRef.current?.focus();
    startCreating(async () => {
      const failure: ActionResult = { ok: false, message: ACTION_ERROR_MESSAGE };
      const result = await settleAction(() => createActivity(payload), failure);
      // No sucesso a action redireciona e a chamada não volta aqui.
      if (!result.ok) setErrorMessage(result.message);
    });
  }

  // Só os rádios da categoria têm `name`: o agrupamento e as setas do teclado dependem dele, e a categoria não é dado
  // sensível. Os demais campos não têm de propósito: um envio antes de o JavaScript carregar não leva o texto para a URL.
  return (
    <>
      {/* A região fica sempre na página: o texto que entra numa região que já existe é anunciado, o de uma nova nem sempre. */}
      <div role="status">
        {isPending && (
          <div className="mt-5 flex items-start gap-3 rounded-[14px] border border-indigo-400/45 bg-primary/15 p-3.5">
            <span aria-hidden="true" className="mt-[3px] size-2.5 shrink-0 rounded-full bg-indigo-400" />
            <div>
              <p className="text-base font-bold">{WAITING_TITLE}</p>
              <p className="mt-1 text-sm text-foreground">{WAITING_NOTE}</p>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        onChange={() => setErrorMessage(null)}
        // A barra fixa do celular cresce com o aviso de erro: o fim do formulário ganha folga para não ficar atrás dela.
        className={cn('mt-5 flex flex-col gap-[18px]', errorMessage !== null && 'max-md:pb-28')}
      >
        {/* O botão de envio fica fora do `fieldset`: desabilitado, ele ainda recebe o foco (`focusableWhenDisabled`). */}
        <fieldset disabled={isPending} className="flex min-w-0 flex-col gap-[18px] disabled:opacity-55">
          <div className={GROUP_CLASS}>
            <label htmlFor="activity-title" className={LABEL_CLASS}>
              Título
            </label>
            <Input
              id="activity-title"
              aria-required="true"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={INPUT_CLASS}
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
              className={TEXTAREA_CLASS}
            />
          </div>

          <fieldset className="min-w-0">
            <legend className={cn(LABEL_CLASS, 'mb-2')}>Categoria</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((item) => (
                <div key={item} className="relative">
                  <input
                    id={`activity-category-${item}`}
                    type="radio"
                    className="peer sr-only"
                    name="category"
                    value={item}
                    checked={category === item}
                    onChange={() => setCategory(item)}
                  />
                  <label htmlFor={`activity-category-${item}`} className={PILL_CLASS}>
                    {category === item && <CheckIcon size={16} />}
                    {CATEGORY_LABELS[item]}
                  </label>
                </div>
              ))}
            </div>
          </fieldset>

          {category === 'cliente' && (
            <div className={GROUP_CLASS}>
              <label htmlFor="activity-client" className={LABEL_CLASS}>
                Cliente (opcional)
              </label>
              <Input
                id="activity-client"
                value={clientLabel}
                onChange={(event) => setClientLabel(event.target.value)}
                className={INPUT_CLASS}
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
              className={INPUT_CLASS}
            />
          </div>
        </fieldset>

        {/* Celular: barra fixa no rodapé, e o erro fica nela para aparecer junto do botão em qualquer rolagem.
            Computador: o mesmo bloco, no fluxo, logo abaixo dos campos. */}
        <div className="fixed inset-x-0 bottom-0 z-20 bg-[linear-gradient(to_top,var(--background)_62%,transparent)] px-4 pt-8 pb-[calc(16px+env(safe-area-inset-bottom))] md:static md:bg-none md:p-0 md:pt-2">
          <div className="mx-auto flex w-full max-w-[480px] flex-col gap-2.5">
            {errorMessage !== null && (
              <p
                role="alert"
                className="rounded-[12px] border border-destructive/45 bg-[color-mix(in_srgb,var(--destructive)_12%,var(--card))] px-3.5 py-3 text-sm text-red-300"
              >
                {errorMessage}
              </p>
            )}
            {/* `focusableWhenDisabled`: enquanto espera, o foco não cai no `body`. */}
            <Button ref={submitRef} type="submit" disabled={isPending} focusableWhenDisabled className={SUBMIT_CLASS}>
              {isPending ? PENDING_LABEL : SUBMIT_LABEL}
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}
