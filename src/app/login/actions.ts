'use server';

import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { emailSchema } from '@/lib/auth/emailSchema';
import { requestMagicLink } from '@/lib/auth/requestMagicLink';
import { safeRedirectPath } from '@/lib/auth/safeRedirectPath';
import { db } from '@/lib/db';
import { describeDbError } from '@/lib/db/describeDbError';
import { env } from '@/lib/env';

export type LoginState =
  | { status: 'idle' }
  | { status: 'invalid'; message: string }
  | { status: 'sent' };

const LOGIN_PATH = '/login';

/**
 * Única Server Action pública (não dá para exigir usuário antes do login): o guard é `requestMagicLink`
 * (e-mail de usuário existente + limite de links ativos). A tela diz a mesma coisa exista o e-mail ou não.
 * Logs só com o motivo ou com o nome e o código do erro: mensagens do Drizzle trazem os parâmetros (e-mail, token).
 */
export async function requestLoginLink(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) return { status: 'invalid', message: parsed.error.issues[0].message };

  const nextValue = formData.get('next');
  const callbackURL = safeRedirectPath(typeof nextValue === 'string' ? nextValue : null, env.BETTER_AUTH_URL);
  const requestHeaders = await headers();

  try {
    const outcome = await requestMagicLink(
      {
        db,
        signInMagicLink: async ({ email, callbackURL: destination }) => {
          await auth.api.signInMagicLink({
            body: { email, callbackURL: destination, errorCallbackURL: LOGIN_PATH },
            headers: requestHeaders,
          });
        },
      },
      { email: parsed.data, callbackURL },
    );
    if (outcome !== 'sent') console.warn(`[login] pedido de link não enviado: ${outcome}`);
  } catch (error) {
    console.error('[login] falha ao pedir o link:', describeDbError(error));
  }
  return { status: 'sent' };
}
