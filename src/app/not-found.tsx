import Link from 'next/link';
import type { JSX } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const TITLE = 'Página não encontrada';
const MESSAGE = 'Este endereço não existe ou o que estava aqui não está mais disponível.';
const LINK_LABEL = 'Ir para Hoje';

/** O 404 do app, no lugar do de Next (em inglês): endereço inexistente ou `notFound()` numa tela. */
export default function NotFoundPage(): JSX.Element {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 px-4">
      <h1 className="text-[28px] font-bold">{TITLE}</h1>
      <p className="text-muted-foreground">{MESSAGE}</p>
      <Link href="/hoje" className={cn(buttonVariants(), 'h-14 rounded-[14px] text-[17px] font-bold')}>
        {LINK_LABEL}
      </Link>
    </main>
  );
}
