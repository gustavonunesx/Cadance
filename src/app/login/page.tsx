import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { safeRedirectPath } from '@/lib/auth/safeRedirectPath';
import { env } from '@/lib/env';
import { LoginForm } from './login-form';

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, next } = await searchParams;
  const nextPath = typeof next === 'string' ? next : null;

  // `disableRefresh`: como em `requireUser`, uma renderização não pode gastar a renovação da sessão.
  const session = await auth.api.getSession({ headers: await headers(), query: { disableRefresh: true } });
  if (session) redirect(safeRedirectPath(nextPath, env.BETTER_AUTH_URL));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4">
      {/* COPY PROVISÓRIA — confirmar com o dono (A10). */}
      <h1 className="text-[28px] font-bold">Entrar</h1>
      <LoginForm next={nextPath ?? ''} hasLinkError={error !== undefined} />
    </main>
  );
}
