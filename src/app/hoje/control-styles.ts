import { cn } from '@/lib/utils';

/**
 * Foco da maquete: contorno sólido de 2 px na cor `--ring`, no lugar do anel translúcido do `Button` e do `Input` (a
 * mesma regra da Rotina).
 */
export const FOCUS_CLASS =
  'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';

// Os botões que desabilitam usam `focusableWhenDisabled` (o foco não cai no `body`): o estilo vai em `data-[disabled]:`.
const BUTTON_CLASS = cn(
  'h-auto min-h-11 rounded-[12px] px-[18px] py-2 text-[15px] leading-tight whitespace-normal motion-reduce:transition-none',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
  FOCUS_CLASS,
);

/** Botão cheio (`variant="default"`). */
export const PRIMARY_BUTTON_CLASS = cn(BUTTON_CLASS, 'font-bold');

/**
 * Botão contornado (`variant="outline"`), com a borda `#3a3e50` da maquete. Os `dark:` repetem fundo e borda porque as
 * regras `dark:` da variante (o app é sempre escuro) vencem as classes sem esse prefixo.
 */
export const OUTLINE_BUTTON_CLASS = cn(
  BUTTON_CLASS,
  'border-[#3a3e50] bg-transparent dark:border-[#3a3e50] dark:bg-transparent',
);

/** Campo da maquete (`Input` e `textarea`): fundo da página sobre o cartão, borda de 3:1 e cantos de 10 px. */
export const FIELD_CLASS = cn('rounded-[10px] border-[#5f6678] bg-background dark:bg-background', FOCUS_CLASS);
