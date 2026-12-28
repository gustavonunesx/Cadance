import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';

/**
 * Lê a sessão no servidor e devolve o `userId`, ou manda para `/login`. Toda Server Action e toda página protegida chama isto primeiro.
 * Não renova a sessão (`disableRefresh`): a renderização de uma tela não grava cookie, então a renovação do dia seria gasta só no
 * banco e o cookie do navegador venceria no prazo contado do login. Quem renova é o navegador (`SessionRefresh`, no layout raiz).
 */
export async function requireUser(): Promise<{ userId: string }> {
  const session = await auth.api.getSession({ headers: await headers(), query: { disableRefresh: true } });
  if (!session) redirect('/login');
  return { userId: session.user.id };
}
