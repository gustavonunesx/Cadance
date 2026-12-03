import { Resend } from 'resend';
import { env } from '@/lib/env';

const resend = new Resend(env.RESEND_API_KEY);

// COPY PROVISÓRIA — confirmar com o dono (A10).
const SUBJECT = 'Seu link de acesso ao Cadence';

// COPY PROVISÓRIA — confirmar com o dono (A10).
function bodyText(url: string): string {
  return [
    'Use o link abaixo para entrar no Cadence. Ele vale por 5 minutos e só pode ser usado uma vez.',
    '',
    url,
    '',
    'Se você não pediu este link, ignore este e-mail.',
  ].join('\n');
}

/** Envia o e-mail do link de login. Lança se o provedor recusar. */
export async function sendMagicLinkEmail({ email, url }: { email: string; url: string }): Promise<void> {
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: email,
    subject: SUBJECT,
    text: bodyText(url),
  });
  if (error) {
    // Distingue nos logs a recusa do provedor de uma falha do banco. Só o nome do erro: nunca e-mail nem URL.
    console.error('[email] envio recusado pelo provedor:', error.name);
    throw new Error(`Falha ao enviar o e-mail de login (${error.name}).`);
  }
}
