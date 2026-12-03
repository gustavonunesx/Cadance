import { and, count, eq, gt, like } from 'drizzle-orm';
import { user, verification } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';

/** Links de login ativos (não usados e não expirados) permitidos ao mesmo tempo. */
export const MAX_ACTIVE_LINKS = 3;

/** Prefixo que o plugin de link mágico grava em `verification.identifier` (fixado pelo teste de integração). */
const MAGIC_LINK_IDENTIFIER_PREFIX = 'magic-link:';

export type MagicLinkOutcome = 'sent' | 'unknown-email' | 'throttled';

export interface MagicLinkRequestDeps {
  db: Database;
  /** Pede o link à biblioteca (`auth.api.signInMagicLink`), que grava o token e chama o envio do e-mail. */
  signInMagicLink: (request: { email: string; callbackURL: string }) => Promise<void>;
  now?: () => Date;
}

/**
 * Guard do pedido de link. A biblioteca manda o e-mail para qualquer endereço (ver V3); aqui só segue
 * quem é usuário existente e só enquanto houver menos de `MAX_ACTIVE_LINKS` links ativos. O limite é
 * global porque o app é de uma pessoa só; com mais usuários, filtrar por e-mail.
 *
 * O limite é "macio": verificar e depois enviar não é atômico, então pedidos simultâneos podem passar de
 * `MAX_ACTIVE_LINKS`. Risco registrado para decisão do dono (A5 e "Riscos" do plano).
 *
 * `email` já normalizado (`emailSchema`) e `callbackURL` já validado (`safeRedirectPath`).
 */
export async function requestMagicLink(
  deps: MagicLinkRequestDeps,
  input: { email: string; callbackURL: string },
): Promise<MagicLinkOutcome> {
  const known = await deps.db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1);
  if (known.length === 0) return 'unknown-email';

  const now = (deps.now ?? (() => new Date()))();
  const [active] = await deps.db
    .select({ total: count() })
    .from(verification)
    .where(and(like(verification.identifier, `${MAGIC_LINK_IDENTIFIER_PREFIX}%`), gt(verification.expiresAt, now)));
  if (active.total >= MAX_ACTIVE_LINKS) return 'throttled';

  await deps.signInMagicLink({ email: input.email, callbackURL: input.callbackURL });
  return 'sent';
}
