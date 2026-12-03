import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { magicLink } from 'better-auth/plugins';

/** O `db` do Drizzle no tipo que o adaptador da biblioteca aceita. */
type AdapterDb = Parameters<typeof drizzleAdapter>[0];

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
    // O pedido de link só passa pelo Server Action (`requestMagicLink`: usuário existente + limite).
    // `disabledPaths` fecha o POST HTTP; `auth.api.signInMagicLink` continua valendo.
    disabledPaths: ['/sign-in/magic-link'],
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
