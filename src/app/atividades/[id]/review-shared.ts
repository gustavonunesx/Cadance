import { ACTION_ERROR_MESSAGE } from '@/app/settleAction';
import type { ActionResult } from '@/app/settleAction';

/** Classes e constantes usadas por mais de um componente da revisão do plano. */

export const FAILURE: ActionResult = { ok: false, message: ACTION_ERROR_MESSAGE };

export const LABEL_CLASS = 'text-sm text-muted-foreground';
// Fundo opaco (o vermelho do alerta já misturado ao cartão, como na Rotina): o erro do plano aparece sobre o degradê do
// rodapé fixo, e um fundo translúcido deixaria o texto de trás aparecer. O texto é `red-300` (o `destructive` não passa
// em 4,5:1 sobre esse fundo).
export const ERROR_CLASS =
  'rounded-[12px] border border-destructive/45 bg-[color-mix(in_srgb,var(--destructive)_12%,var(--card))] px-3.5 py-3 text-sm text-red-300';
/** Contorno sólido de 2 px no foco (o da Rotina): o anel translúcido do `Button` quase some sobre o índigo cheio. */
export const FOCUS_CLASS =
  'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';
// Os botões que desabilitam usam `focusableWhenDisabled` (o foco não cai no `body`): o estilo vai em `data-[disabled]:`.
export const BUTTON_CLASS = `h-11 rounded-[12px] px-[18px] text-[15px] data-[disabled]:pointer-events-none data-[disabled]:opacity-50 ${FOCUS_CLASS}`;
// O `variant="outline"` da maquete: sem fundo e com a borda #3a3e50. Os `dark:` repetem fundo e borda porque as variantes
// do `Button` têm regras `dark:` (o app é sempre escuro) que, sem isso, repintariam os dois.
export const OUTLINE_BUTTON_CLASS = `${BUTTON_CLASS} border-[#3a3e50] bg-transparent dark:border-[#3a3e50] dark:bg-transparent`;

// Campos: 48 px, canto de 10 px e borda #5f6678 (3:1 sobre o fundo e sobre o cartão). Fundo da página, mais escuro que o
// cartão onde o campo fica; o `dark:` repete o fundo porque o `Input` pinta `dark:bg-input/30`. O `md:text-base` mantém os
// 16 px que o `Input` reduz para 14 px a partir do `md`.
export const INPUT_CLASS =
  'h-12 rounded-[10px] border-[#5f6678] bg-background px-3 text-base md:text-base dark:bg-background';
/** `select` com o mesmo desenho e o mesmo foco do `Input`. */
export const SELECT_CLASS =
  'h-12 w-full min-w-0 rounded-[10px] border border-[#5f6678] bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';
