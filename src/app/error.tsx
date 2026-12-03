'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { Button } from '@/components/ui/button';

// COPY PROVISÓRIA — confirmar com o dono (A10).
const TITLE = 'Algo deu errado';
const MESSAGE = 'Não foi possível carregar esta tela agora. Tente de novo em instantes.';
const RETRY_LABEL = 'Tentar de novo';

/** Falha inesperada ao abrir uma tela (por exemplo, banco fora do ar). `error.message` nunca vai para a tela. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  /** `reset` sozinho só redesenha a resposta que falhou: para um erro do servidor é preciso pedir a página de novo. */
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 px-4">
      <h1 className="text-[28px] font-bold">{TITLE}</h1>
      <p role="alert" className="text-muted-foreground">
        {MESSAGE}
      </p>
      <Button type="button" onClick={retry} className="h-14 rounded-[14px] text-[17px] font-bold">
        {RETRY_LABEL}
      </Button>
    </main>
  );
}
