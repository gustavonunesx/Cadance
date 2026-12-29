import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { SESSION_REFRESH_PATH, SessionRefresh } from '@/components/session-refresh';

type Listener = () => void;

interface FakeDocument {
  visibilityState: 'visible' | 'hidden';
  addEventListener: Mock<(type: string, listener: Listener) => void>;
  removeEventListener: Mock<(type: string, listener: Listener) => void>;
}

// `useEffect` roda o efeito na hora e guarda o cleanup: dá para exercitar o componente sem DOM nem renderizador.
const effects = vi.hoisted(() => ({ cleanups: [] as Array<() => void> }));
vi.mock('react', () => ({
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (typeof cleanup === 'function') effects.cleanups.push(cleanup);
  },
}));

let fakeDocument: FakeDocument;
let fetchMock: Mock<(input: string) => Promise<unknown>>;

beforeEach(() => {
  effects.cleanups.length = 0;
  fakeDocument = {
    visibilityState: 'visible',
    addEventListener: vi.fn<(type: string, listener: Listener) => void>(),
    removeEventListener: vi.fn<(type: string, listener: Listener) => void>(),
  };
  fetchMock = vi.fn<(input: string) => Promise<unknown>>().mockImplementation(async () => new Response('{}'));
  vi.stubGlobal('document', fakeDocument);
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** O ouvinte que o componente registrou para `visibilitychange`. */
function visibilityListener(): Listener {
  const registration = fakeDocument.addEventListener.mock.calls.find(([type]) => type === 'visibilitychange');
  if (!registration) throw new Error('o componente não registrou o ouvinte de visibilitychange');
  return registration[1];
}

// Sem esta chamada o cookie do navegador vence no prazo contado do login (a leitura no servidor não renova): ver
// `requireUser`.
describe('SessionRefresh (renova a sessão a partir do navegador)', () => {
  it('ao montar com a aba visível, chama a rota de renovação', () => {
    SessionRefresh();

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(SESSION_REFRESH_PATH);
  });

  it('lê a resposta até o fim: sem isso o navegador deixa o pedido aberto', async () => {
    const response = new Response('{}');
    fetchMock.mockResolvedValue(response);

    SessionRefresh();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(response.bodyUsed).toBe(true);
  });

  it('ao montar com a aba oculta, não chama', () => {
    fakeDocument.visibilityState = 'hidden';

    SessionRefresh();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('chama de novo quando a aba volta a ficar visível e não chama quando ela sai de vista', () => {
    fakeDocument.visibilityState = 'hidden';
    SessionRefresh();
    const onVisibilityChange = visibilityListener();

    fakeDocument.visibilityState = 'visible';
    onVisibilityChange();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(SESSION_REFRESH_PATH);

    fakeDocument.visibilityState = 'hidden';
    onVisibilityChange();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ao desmontar, remove o mesmo ouvinte que registrou', () => {
    SessionRefresh();
    const registered = visibilityListener();

    effects.cleanups.forEach((cleanup) => cleanup());

    expect(fakeDocument.removeEventListener).toHaveBeenCalledExactlyOnceWith('visibilitychange', registered);
  });

  it('falha de rede é ignorada: não lança e não deixa rejeição sem tratamento', async () => {
    const unhandled = vi.fn<(reason: unknown) => void>();
    process.on('unhandledRejection', unhandled);
    try {
      // Função comum, não `vi.fn`: o espião do Vitest observa a promessa devolvida e a daria como tratada.
      vi.stubGlobal('fetch', () => Promise.reject(new Error('sem rede')));

      expect(() => SessionRefresh()).not.toThrow();
      // O Node só reporta uma rejeição sem tratamento depois que a fila de microtarefas esvazia.
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});
