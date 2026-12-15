import { ACTION_ERROR_MESSAGE } from '@/app/settleAction';
import type { ActionResult } from '@/app/settleAction';

/** Classes e constantes usadas por mais de um componente da revisão do plano. */

export const FAILURE: ActionResult = { ok: false, message: ACTION_ERROR_MESSAGE };

export const LABEL_CLASS = 'text-sm text-muted-foreground';
export const ERROR_CLASS = 'rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-destructive';
// Os botões que desabilitam usam `focusableWhenDisabled` (o foco não cai no `body`): o estilo vai em `data-[disabled]:`.
export const BUTTON_CLASS = 'h-11 rounded-xl px-4 data-[disabled]:pointer-events-none data-[disabled]:opacity-50';
