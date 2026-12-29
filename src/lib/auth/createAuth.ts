import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { magicLink } from 'better-auth/plugins';
import { describeDbError } from '@/lib/db/describeDbError';

/**
 * Prazo do login: 90 dias sem abrir o app (pedido do dono; o padrão da biblioteca é 7). Abrir o app renova o prazo
 * (ver `SessionRefresh`). Não há botão de sair: trocar o `BETTER_AUTH_SECRET` derruba todas as sessões.
 */
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

/** O `db` do Drizzle no tipo que o adaptador da biblioteca aceita. */
type AdapterDb = Parameters<typeof drizzleAdapter>[0];

/** Texto no lugar de um objeto: ele pode carregar parâmetros de consulta (o token da sessão) ou dados do usuário. */
const OMITTED_OBJECT = '[objeto omitido]';

/**
 * Destino de tudo o que a biblioteca loga (opção `logger.log`). O log padrão dela imprime o que recebe, e com o banco
 * fora ela recebe o erro do Drizzle inteiro: o SQL, os `params` (o token cru da sessão do cookie) e, no `cause`, o
 * endereço e a porta do banco. Aqui erro vira só nome e código (`describeDbError`), qualquer outro objeto fica de fora
 * e texto e número passam. Todos os argumentos passam pelo filtro, o primeiro também: `logger.error(e)` entrega o erro
 * no lugar do texto. O prefixo vai como argumento à parte para que um `%` do texto nunca vire formatação.
 */
function logAuthEvent(level: string, ...parts: unknown[]): void {
  const safeParts = parts.map((part) => {
    if (part instanceof Error) return describeDbError(part);
    return typeof part === 'object' && part !== null ? OMITTED_OBJECT : part;
  });
  if (level === 'error') console.error('[auth]', ...safeParts);
  else if (level === 'warn') console.warn('[auth]', ...safeParts);
  else console.log('[auth]', ...safeParts);
}

export interface AuthDeps {
  db: AdapterDb;
  secret: string;
  baseURL: string;
  /** Entrega o e-mail do link; recebe só o que o e-mail precisa. */
  sendMagicLink: (message: { email: string; url: string }) => Promise<void>;
}

/**
 * Fábrica da instância do Better Auth. Recebe tudo por parâmetro (nada de `env` aqui) para rodar igual
 * no app, no CLI que gera o schema e nos testes com PGlite. O adaptador descobre as tabelas pelo schema
 * do próprio `db` (`drizzle({ client, schema })`).
 */
export function createAuth({ db, secret, baseURL, sendMagicLink }: AuthDeps) {
  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, { provider: 'pg' }),
    // Ids uuid: `availability.user_id` (uuid) referencia `user.id`.
    advanced: { database: { generateId: 'uuid' } },
    session: { expiresIn: SESSION_MAX_AGE_SECONDS },
    // O pedido de link só passa pelo Server Action (`requestMagicLink`: usuário existente + limite).
    // `disabledPaths` fecha o POST HTTP; `auth.api.signInMagicLink` continua valendo.
    disabledPaths: ['/sign-in/magic-link'],
    // Sem isto, cada leitura de sessão com o banco fora imprime o token cru da sessão e o endereço do banco.
    logger: { log: logAuthEvent },
    plugins: [
      magicLink({
        // Cadastro desligado. O plugin só barra na verificação do link (new_user_signup_disabled);
        // no pedido ele envia mesmo assim — quem barra e-mail desconhecido é `requestMagicLink`.
        disableSignUp: true,
        // Em `verification` fica o hash do token, não o token que vai no link do e-mail. Assim quem lê o
        // banco, ou o log da biblioteca quando uma consulta falha (ele imprime os parâmetros), não consegue
        // abrir o link. O prefixo `magic-link:` do `identifier` permanece, então o guard de
        // `requestMagicLink` continua contando os links ativos.
        storeToken: 'hashed',
        sendMagicLink: async ({ email, url }) => sendMagicLink({ email, url }),
      }),
      nextCookies(), // sempre o último plugin
    ],
  });
}
