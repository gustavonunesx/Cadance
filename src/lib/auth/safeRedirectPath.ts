const FALLBACK_PATH = '/rotina';
/** Acima disso `next` não é um caminho legítimo do app e não vale ecoá-lo de volta no `Location`. */
const MAX_NEXT_LENGTH = 2048;
/** `%2F` e `%5C`, em qualquer caixa: o mesmo `ENCODED_PATH_SEPARATOR_PATTERN` do `trusted-origins` da biblioteca de login. */
const ENCODED_PATH_SEPARATOR_PATTERN = /%2[fF]|%5[cC]/;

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
 *
 * Só http(s) passa, e antes da comparação de origem: `blob:http://localhost:3000/abc` tem a origem do
 * site e voltaria como URL absoluta, e com um `siteOrigin` opaco (sem esquema) `javascript:` empata em
 * 'null'. `next` vem da query string, então também cai no padrão o que não é texto ou passa de 2048 caracteres.
 *
 * Separador codificado no caminho também cai no padrão: a biblioteca de login (`isSafeRelativeURL`) o recusa
 * e responderia 403 ao abrir o link do e-mail, que chegaria quebrado com o token intacto. Como lá, só o
 * caminho é olhado: na query ele passa.
 */
export function safeRedirectPath(next: string | null | undefined, siteOrigin: string): string {
  if (typeof next !== 'string' || !next || next.length > MAX_NEXT_LENGTH) return FALLBACK_PATH;
  if (hasForbiddenCharacter(next)) return FALLBACK_PATH;

  let resolved: URL;
  try {
    resolved = new URL(next, siteOrigin);
  } catch {
    return FALLBACK_PATH;
  }

  if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return FALLBACK_PATH;
  if (resolved.origin !== new URL(siteOrigin).origin) return FALLBACK_PATH;
  if (resolved.pathname.startsWith('//')) return FALLBACK_PATH;
  if (ENCODED_PATH_SEPARATOR_PATTERN.test(resolved.pathname)) return FALLBACK_PATH;
  return `${resolved.pathname}${resolved.search}`;
}
