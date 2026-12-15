import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RootLayout from '@/app/layout';
import { SessionRefresh } from '@/components/session-refresh';

// As fontes só funcionam dentro do build do Next (as chamadas são trocadas na compilação), e o CSS global passa pelo
// PostCSS do Tailwind, que o Vitest não carrega.
vi.mock('next/font/google', () => ({
  Inter: () => ({ variable: 'fonte-inter' }),
  JetBrains_Mono: () => ({ variable: 'fonte-mono' }),
}));
vi.mock('@/app/globals.css', () => ({}));

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Procura, sem renderizar, um elemento do tipo dado em `props.children` (em qualquer profundidade). */
function contains(node: React.ReactNode, type: unknown): boolean {
  if (Array.isArray(node)) return node.some((child) => contains(child, type));
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return false;
  return node.type === type || contains(node.props.children, type);
}

describe('layout raiz', () => {
  // Está no layout raiz para cobrir todas as telas, `/login` incluída. Sem ele o cookie de sessão vence no 7º dia.
  it('monta o SessionRefresh', () => {
    // Não é um mock: o Vitest compila o JSX do layout no modo clássico (`React.createElement`), que procura o
    // `React` global.
    vi.stubGlobal('React', React);

    const tree = RootLayout({ children: null });

    expect(contains(tree, SessionRefresh)).toBe(true);
  });
});
