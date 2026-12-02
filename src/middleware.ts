import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Redirecionamento OTIMISTA: só olha se o cookie de sessão existe, não se ele vale.
 * Não redireciona `/login` para `/rotina` por existir cookie: com cookie velho isso faria laço com
 * `requireUser()` — a página `/login` é que consulta a sessão de verdade.
 */
export function middleware(request: NextRequest): NextResponse {
  if (getSessionCookie(request)) return NextResponse.next();

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Tudo, menos o login, as rotas da biblioteca e os arquivos estáticos.
  matcher: ['/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)'],
};
