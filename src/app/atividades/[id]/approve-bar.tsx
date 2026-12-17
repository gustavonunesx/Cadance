import type { JSX } from 'react';
import { Duration } from '@/components/duration';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DraftSummary } from './plan-draft';
import { ERROR_CLASS, FOCUS_CLASS } from './review-shared';

const BAR_CLASS = cn(
  // Celular: barra fixa no rodapé (o menu de baixo some nesta tela), com um degradê que apaga o que rola por trás. Em
  // telas largas o conteúdo fica na coluna de 480 px.
  'fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] px-4 pt-8 pb-[calc(16px+env(safe-area-inset-bottom))]',
  'bg-[linear-gradient(to_top,var(--background)_62%,transparent)]',
  // Computador: um cartão comum, sob os campos de prioridade e prazo.
  'lg:static lg:mx-0 lg:mt-5 lg:max-w-none lg:self-start lg:p-4',
  'lg:rounded-[14px] lg:border lg:border-border lg:bg-card lg:bg-none',
);
const SUBMIT_CLASS = cn(
  'h-auto min-h-14 w-full rounded-[14px] px-4 py-3 text-[17px] font-bold whitespace-normal data-[disabled]:pointer-events-none data-[disabled]:bg-card data-[disabled]:text-muted-foreground data-[disabled]:shadow-[inset_0_0_0_1px_var(--border)]',
  FOCUS_CLASS,
);

function SummaryText({ approved, total, minutes }: DraftSummary): JSX.Element {
  if (approved === 0) return <>Nenhuma etapa aprovada ainda</>;
  return (
    <>
      {`${approved} de ${total} ${total === 1 ? 'etapa aprovada' : 'etapas aprovadas'} · `}
      <Duration minutes={minutes} /> entram no cronograma
    </>
  );
}

interface ApproveBarProps {
  summary: DraftSummary;
  isSaving: boolean;
  errorMessage: string | null;
  savedMessage: string | null;
  onSave: () => void;
  /** Onde a barra fica na grade do computador. */
  className?: string;
}

/**
 * "Aprovar plano" e o que ele vai fazer. O botão é `type="button"` (o formulário não envia nada: ver `PlanReview`) e
 * `role="alert"` / `role="status"` ficam aqui, junto do botão que os provoca.
 */
export function ApproveBar({
  summary,
  isSaving,
  errorMessage,
  savedMessage,
  onSave,
  className,
}: ApproveBarProps): JSX.Element {
  return (
    <div className={cn(BAR_CLASS, className)}>
      {errorMessage !== null && (
        <p role="alert" className={cn(ERROR_CLASS, 'mb-2.5')}>
          {errorMessage}
        </p>
      )}
      <p className="mb-2.5 text-center text-[13px] text-muted-foreground lg:mb-3 lg:text-left lg:text-sm">
        <SummaryText {...summary} />
      </p>
      <Button type="button" onClick={onSave} disabled={isSaving} focusableWhenDisabled className={SUBMIT_CLASS}>
        {isSaving ? 'Salvando…' : 'Aprovar plano'}
      </Button>
      <p
        role="status"
        className={savedMessage === null ? 'sr-only' : 'mt-2.5 text-center text-sm text-success lg:text-left'}
      >
        {savedMessage}
      </p>
    </div>
  );
}
