import Link from 'next/link';
import type { JSX } from 'react';
import { PlusIcon } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Botão cheio "Nova atividade", do cabeçalho da lista e do estado vazio. O `buttonVariants` só devolve texto de classes
 * (não passa pelo `twMerge`): o `cn` é que deixa as daqui vencerem as dele. O foco é o contorno do projeto, como no
 * "Salvar rotina", no lugar do anel translúcido do `Button`.
 */
export function NewActivityLink({ className }: { className?: string }): JSX.Element {
  return (
    <Link
      href="/atividades/nova"
      className={cn(
        buttonVariants(),
        'h-auto min-h-11 gap-2 rounded-[12px] pr-3.5 pl-3 text-sm font-bold motion-reduce:transition-none lg:pr-[18px] lg:pl-3.5 lg:text-[15px]',
        'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
        className,
      )}
    >
      {/* O `size-` na classe é de propósito: o `buttonVariants` força 16 px nos ícones que não o trazem. */}
      <PlusIcon className="size-[18px]" />
      Nova atividade
    </Link>
  );
}
