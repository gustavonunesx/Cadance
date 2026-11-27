const FALLBACK_PATH = '/rotina';

/** Barra invertida e caracteres de controle: o navegador trata `/\evil.com` e `/<TAB>/evil.com` como `//evil.com`. */
function hasForbiddenCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '\\' || code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Barreira do app contra redirecionamento aberto: devolve um caminho do próprio site (`/algo?query`)
 * ou `/rotina`. Não depende do `trustedOrigins` da biblioteca de login.
 *
 * Resolve `next` contra a origem do site e só aceita se continuar nela. O teste extra do `//` cobre
 * `/.//evil.com`: o `new URL` o resolve na mesma origem com `pathname` `//evil.com`, que devolvido
 * como `Location` seria um redirecionamento para outro host.
 */
export function safeRedirectPath(next: string | null | undefined, siteOrigin: string): string {
  if (!next || hasForbiddenCharacter(next)) return FALLBACK_PATH;

  let resolved: URL;
  try {
    resolved = new URL(next, siteOrigin);
  } catch {
    return FALLBACK_PATH;
  }

  if (resolved.origin !== new URL(siteOrigin).origin) return FALLBACK_PATH;
  if (resolved.pathname.startsWith('//')) return FALLBACK_PATH;
  return `${resolved.pathname}${resolved.search}`;
}
