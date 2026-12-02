'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { requestLoginLink } from './actions';
import type { LoginState } from './actions';

// COPY PROVISÓRIA — confirmar com o dono (A10).
const EMAIL_LABEL = 'E-mail';
const SUBMIT_LABEL = 'Enviar link';
// Frases do SPEC-ROT §8 (qualquer valor de `?error` mostra LINK_ERROR_MESSAGE).
const SENT_MESSAGE = 'Se esse e-mail estiver cadastrado, enviamos um link';
const LINK_ERROR_MESSAGE = 'Link inválido ou expirado';

const INITIAL_STATE: LoginState = { status: 'idle' };

export function LoginForm({ next, hasLinkError }: { next: string; hasLinkError: boolean }) {
  const [state, formAction, isPending] = useActionState(requestLoginLink, INITIAL_STATE);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {hasLinkError && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/45 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {LINK_ERROR_MESSAGE}
        </p>
      )}
      <label htmlFor="email" className="text-sm text-muted-foreground">
        {EMAIL_LABEL}
      </label>
      <Input id="email" name="email" type="email" autoComplete="email" required className="h-12 text-base" />
      <input type="hidden" name="next" value={next} />
      <Button type="submit" disabled={isPending} className="h-14 rounded-[14px] text-[17px] font-bold">
        {SUBMIT_LABEL}
      </Button>
      {state.status === 'invalid' && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      {state.status === 'sent' && (
        <p role="status" className="text-sm text-muted-foreground">
          {SENT_MESSAGE}
        </p>
      )}
    </form>
  );
}
