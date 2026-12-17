import { randomUUID } from 'node:crypto';
import { and, count, eq, gt, like } from 'drizzle-orm';
import { describeDbError } from '@/lib/db/describeDbError';
import { user, verification } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';

/** Links de login ativos (não usados e não expirados) permitidos ao mesmo tempo. */
export const MAX_ACTIVE_LINKS = 3;

/** Prefixo que o plugin de link mágico grava em `verification.identifier` (fixado pelo teste de integração). */
const MAGIC_LINK_IDENTIFIER_PREFIX = 'magic-link:';

/** A reserva também começa com o prefixo do link: é isso que a faz entrar na contagem dos links ativos. */
const RESERVATION_IDENTIFIER_PREFIX = `${MAGIC_LINK_IDENTIFIER_PREFIX}reservation:`;

/**
 * Validade da reserva: cobre só a janela até a biblioteca gravar o link real e, se o processo morrer antes de apagá-la,
 * é o que a limpa.
 */
const RESERVATION_TTL_MS = 60_000;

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
 * Reservar e só depois contar: checar e depois enviar deixava pedidos simultâneos contarem 0 antes de qualquer
 * gravação (25 pedidos, 25 e-mails). Cada pedido grava uma reserva (linha de `verification` com o prefixo
 * `magic-link:`, que a contagem enxerga) e então conta os links ativos, a própria reserva e as dos pedidos em
 * andamento incluídas; por isso a recusa é `>` e não `>=`. Ordenados pelo instante da contagem, o j-ésimo pedido
 * que envia enxerga ao menos j reservas ou links, então enviam no máximo `MAX_ACTIVE_LINKS`. A biblioteca grava o
 * link real antes de mandar o e-mail e a reserva só é apagada no fim do pedido (se o processo morrer antes, expira
 * sozinha): durante o envio, reserva e link real contam juntos, e pedidos sobrepostos podem ser recusados mesmo
 * quando, um depois do outro, passariam.
 *
 * Sem prender conexão: o pool tem 2 conexões e a biblioteca precisa de outra durante `signInMagicLink`, então
 * segurar uma (transação ou `pg_advisory_lock` em volta do envio) é deadlock. Sob corrida o guard falha para o lado
 * seguro: pode recusar mais do que o necessário, nunca envia a mais.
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
  const reservation = await reserveSlot(deps.db, now);
  try {
    if ((await countActiveLinks(deps.db, now)) > MAX_ACTIVE_LINKS) return 'throttled';

    await deps.signInMagicLink({ email: input.email, callbackURL: input.callbackURL });
    return 'sent';
  } finally {
    await releaseSlot(deps.db, reservation);
  }
}

/** Grava a reserva da vaga e devolve o `identifier` dela, para apagá-la depois. */
async function reserveSlot(db: Database, now: Date): Promise<string> {
  const identifier = `${RESERVATION_IDENTIFIER_PREFIX}${randomUUID()}`;
  await db
    .insert(verification)
    .values({ identifier, value: '{}', expiresAt: new Date(now.getTime() + RESERVATION_TTL_MS) });
  return identifier;
}

/** Links ativos e reservas em andamento (as dos outros pedidos e a deste). */
async function countActiveLinks(db: Database, now: Date): Promise<number> {
  const [active] = await db
    .select({ total: count() })
    .from(verification)
    .where(and(like(verification.identifier, `${MAGIC_LINK_IDENTIFIER_PREFIX}%`), gt(verification.expiresAt, now)));
  return active.total;
}

/**
 * Apaga a reserva. Melhor esforço: se falhar, ela expira sozinha, e a falha de limpeza não pode mudar o resultado
 * nem esconder o erro de `signInMagicLink`. Log só com o nome e o código do erro (a mensagem do Drizzle traz o SQL e
 * os parâmetros).
 */
async function releaseSlot(db: Database, identifier: string): Promise<void> {
  try {
    await db.delete(verification).where(eq(verification.identifier, identifier));
  } catch (error) {
    console.error('[login] falha ao liberar a reserva do link:', describeDbError(error));
  }
}
