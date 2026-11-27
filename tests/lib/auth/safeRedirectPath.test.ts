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

  it('mantém um caminho válido com query', () => {
    expect(safeRedirectPath('/rotina?semana=2', ORIGIN)).toBe('/rotina?semana=2');
  });

  it('aceita URL absoluta da mesma origem e devolve só o caminho', () => {
    expect(safeRedirectPath('http://localhost:3000/projetos?x=1', ORIGIN)).toBe('/projetos?x=1');
  });
});
