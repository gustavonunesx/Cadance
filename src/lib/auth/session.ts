import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';

/** Lê a sessão no servidor e devolve o `userId`, ou manda para `/login`. Toda Server Action e toda página protegida chama isto primeiro. */
export async function requireUser(): Promise<{ userId: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  return { userId: session.user.id };
}
