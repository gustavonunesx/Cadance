import { describe, it, expect } from 'vitest';
import { safeRedirectPath } from '@/lib/auth/safeRedirectPath';

const ORIGIN = 'http://localhost:3000';
const FALLBACK = '/rotina';

describe('safeRedirectPath', () => {
  it.each([
    { caso: 'URL sem protocolo (//evil.com)', next: '//evil.com' },
    { caso: 'barra invertida (/\\evil.com)', next: '/\\evil.com' },
    { caso: 'barra e barra invertida (/\\/evil.com)', next: '/\\/evil.com' },
    { caso: 'TAB no meio (/<TAB>/evil.com)', next: '/\t/evil.com' },
    { caso: 'URL absoluta de outra origem', next: 'https://evil.com/x' },
    { caso: 'ponto no caminho (/.//evil.com resolve para //evil.com)', next: '/.//evil.com' },
    { caso: 'esquema javascript:', next: 'javascript:alert(1)' },
    // Sem a checagem de caracteres proibidos o `new URL` devolveria `/ro%07tina` (mesma origem).
    { caso: 'caractere de controle no meio do caminho', next: '/ro\u0007tina' },
    // Os extremos da faixa proibida: 0x1f é o último controle e 0x7f (DEL) fica logo acima do ASCII imprimível.
    { caso: 'controle 0x1f no meio do caminho', next: '/ro\u001ftina' },
    { caso: 'DEL (0x7f) no meio do caminho', next: '/ro\u007ftina' },
    // Mesmo host, mas esquema ou porta diferentes: é outra origem.
    { caso: 'URL absoluta com outro esquema no mesmo host (https)', next: 'https://localhost:3000/x' },
    { caso: 'URL absoluta com outra porta', next: 'http://localhost:3001/x' },
    // `blob:http://localhost:3000/abc` tem a origem do site e voltaria como URL absoluta, não como caminho.
    { caso: 'esquema blob: com a origem do site', next: 'blob:http://localhost:3000/abc' },
    // A biblioteca de login recusa `%2F` e `%5C` (qualquer caixa) no caminho e responde 403 ao abrir o link do e-mail;
    // o `new URL` os mantém codificados e o resultado ainda seria um caminho da mesma origem.
    { caso: 'barra codificada (/%2F)', next: '/%2F' },
    { caso: 'barras codificadas em minúsculas (/%2f%2fevil.com)', next: '/%2f%2fevil.com' },
    { caso: 'barra invertida codificada (/a%5Cb)', next: '/a%5Cb' },
    { caso: 'barra invertida codificada em minúsculas (/a%5cb)', next: '/a%5cb' },
    { caso: 'barra codificada em URL absoluta da mesma origem', next: 'http://localhost:3000/a%2Fb' },
  ])('recusa $caso', ({ next }) => {
    expect(safeRedirectPath(next, ORIGIN)).toBe(FALLBACK);
  });

  it.each([
    { caso: 'texto vazio', next: '' },
    { caso: 'null', next: null },
    { caso: 'undefined', next: undefined },
  ])('usa o caminho padrão para $caso', ({ next }) => {
    expect(safeRedirectPath(next, ORIGIN)).toBe(FALLBACK);
  });

  it('usa o caminho padrão quando a URL é inválida e o `new URL` lança', () => {
    expect(safeRedirectPath('http://', ORIGIN)).toBe(FALLBACK);
  });

  // `next` vem da query string: em tempo de execução pode não ser texto, apesar do tipo.
  it.each([
    { caso: 'número', next: 42 },
    { caso: 'objeto', next: { path: '/rotina' } },
    { caso: 'lista', next: ['/projetos'] },
  ])('usa o caminho padrão quando `next` é $caso', ({ next }) => {
    expect(safeRedirectPath(next as unknown as string, ORIGIN)).toBe(FALLBACK);
  });

  it.each([
    { caso: '3000 caracteres', length: 3000 },
    { caso: '2049 caracteres (um acima do limite)', length: 2049 },
  ])('recusa um caminho com $caso', ({ length }) => {
    expect(safeRedirectPath(`/${'a'.repeat(length - 1)}`, ORIGIN)).toBe(FALLBACK);
  });

  it('aceita um caminho com exatamente 2048 caracteres (o limite)', () => {
    const path = `/${'a'.repeat(2047)}`;

    expect(safeRedirectPath(path, ORIGIN)).toBe(path);
  });

  // `new URL('localhost:3000').origin` é 'null', o mesmo de `javascript:`: sem checar o protocolo, o empate devolveria `alert(1)`.
  it('recusa javascript: quando a origem do site é opaca (sem http/https)', () => {
    expect(safeRedirectPath('javascript:alert(1)', 'localhost:3000')).toBe(FALLBACK);
  });

  it('mantém um caminho válido com query', () => {
    expect(safeRedirectPath('/rotina?semana=2', ORIGIN)).toBe('/rotina?semana=2');
  });

  // A biblioteca só olha o caminho (corta em `?` e `#`): separador codificado na query ela aceita, então o app também.
  it.each([
    { caso: '%2F', next: '/rotina?volta=%2Fprojetos' },
    { caso: '%5C', next: '/rotina?volta=%5Cprojetos' },
  ])('mantém $caso codificado na query (só o caminho é checado)', ({ next }) => {
    expect(safeRedirectPath(next, ORIGIN)).toBe(next);
  });

  it('aceita URL absoluta da mesma origem e devolve só o caminho', () => {
    expect(safeRedirectPath('http://localhost:3000/projetos?x=1', ORIGIN)).toBe('/projetos?x=1');
  });
});
