import { useEffect, useId, useRef, useState, useTransition } from 'react';
import type { SubmitEvent } from 'react';
import { settleAction } from '@/app/settleAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EXECUTION_REASONS, executionLogSchema } from '@/lib/execution/schema';
import { cn } from '@/lib/utils';
import { registerExecution } from './actions';
import type { RegisterResult } from './actions';
import { toLogPayload, UNANSWERED_MESSAGE } from './record-draft';
import type { ExecutionReason, RecordDraft } from './record-draft';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const REASON_LABELS: Record<ExecutionReason, string> = {
  faltou_tempo: 'Faltou tempo',
  mais_dificil_que_esperado: 'Mais difícil que o esperado',
  compromisso_inesperado: 'Compromisso inesperado',
  cansaco: 'Cansaço',
  mudanca_prioridade: 'Mudou a prioridade',
  outro: 'Outro',
};
const FAILURE: RegisterResult = { ok: false, message: UNANSWERED_MESSAGE };

const LABEL_CLASS = 'text-sm text-muted-foreground';
const FOCUS_OUTLINE_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';
// Os botões que desabilitam usam `focusableWhenDisabled` (o foco não cai no `body`): o estilo vai em `data-[disabled]:`.
export const BUTTON_CLASS =
  'h-auto min-h-11 rounded-xl px-4 py-2 whitespace-normal data-[disabled]:pointer-events-none data-[disabled]:opacity-50';
const CHIP_CLASS = 'h-auto min-h-11 rounded-full px-3.5 py-2 whitespace-normal';

interface RecordFormProps {
  stepId: string;
  initialMinutes: number;
  initialCompleted: boolean;
  onCancel: () => void;
  onSaved: (sessionMinutes: number) => void;
  /** A sessão já estava gravada com outros valores. */
  onAlreadyRecorded: (message: string) => void;
}

export function RecordForm({
  stepId,
  initialMinutes,
  initialCompleted,
  onCancel,
  onSaved,
  onAlreadyRecorded,
}: RecordFormProps) {
  // P7: uma chave por abertura. Reenviar este formulário (toque duplo, resposta perdida) não soma de novo.
  const [sessionKey] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<RecordDraft>({
    minutes: String(initialMinutes),
    completed: initialCompleted,
    reason: null,
    note: '',
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const reasonsId = useId();

  // O botão que abriu o registro sumiu: o foco vem para o título (num campo, abriria o teclado do celular).
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  function edit(changes: Partial<RecordDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
    setErrorMessage(null);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const payload = toLogPayload(stepId, sessionKey, draft);
    const parsed = executionLogSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0].message);
      return;
    }

    setErrorMessage(null);
    startSaving(async () => {
      const result = await settleAction(() => registerExecution(payload), FAILURE);
      if (result.ok) onSaved(parsed.data.sessionMinutes);
      else if ('alreadyRecorded' in result) onAlreadyRecorded(result.message);
      else setErrorMessage(result.message);
    });
  }

  // Os campos não têm `name` de propósito: um envio antes de o JavaScript carregar não leva o texto para a URL.
  return (
    <form onSubmit={handleSubmit} aria-labelledby={headingId} className="flex flex-col gap-3 border-t pt-3">
      <h3 id={headingId} ref={headingRef} tabIndex={-1} className={cn('font-bold', FOCUS_OUTLINE_CLASS)}>
        Como foi a sessão?
      </h3>

      <label className="flex items-center gap-2">
        <span className={LABEL_CLASS}>Minutos</span>
        <Input
          inputMode="numeric"
          value={draft.minutes}
          onChange={(event) => edit({ minutes: event.target.value })}
          className="h-11 w-20 text-base"
        />
      </label>

      <label className="flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          checked={draft.completed}
          onChange={(event) => edit({ completed: event.target.checked })}
          className={cn('size-5 accent-primary', FOCUS_OUTLINE_CLASS)}
        />
        Concluí esta etapa
      </label>

      <div role="group" aria-labelledby={reasonsId} className="flex flex-col gap-2">
        <p id={reasonsId} className={LABEL_CLASS}>
          Saiu do planejado? Toque um motivo.
        </p>
        <div className="flex flex-wrap gap-2">
          {EXECUTION_REASONS.map((reason) => {
            const isChosen = draft.reason === reason;
            return (
              <Button
                key={reason}
                type="button"
                variant={isChosen ? 'default' : 'outline'}
                aria-pressed={isChosen}
                // Tocar de novo desmarca: o motivo é opcional.
                onClick={() => edit({ reason: isChosen ? null : reason })}
                className={CHIP_CLASS}
              >
                {REASON_LABELS[reason]}
              </Button>
            );
          })}
        </div>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className={LABEL_CLASS}>Nota (opcional)</span>
        <textarea
          rows={2}
          value={draft.note}
          onChange={(event) => edit({ note: event.target.value })}
          className="w-full min-w-0 rounded-lg border border-input bg-card px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>

      {errorMessage !== null && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving} focusableWhenDisabled className={BUTTON_CLASS}>
          {isSaving ? 'Registrando…' : draft.completed ? 'Registrar e concluir a etapa' : 'Registrar'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isSaving}
          focusableWhenDisabled
          onClick={onCancel}
          className={BUTTON_CLASS}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
