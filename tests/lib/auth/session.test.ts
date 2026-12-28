import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '@/app/login/page';
import { SESSION_REFRESH_PATH } from '@/components/session-refresh';
import { createAuth } from '@/lib/auth/createAuth';
import { createUser } from '@/lib/auth/createUser';
import { requireUser } from '@/lib/auth/session';
import { account, session, user, verification } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (requisição do Next, ambiente e a instância ligada ao `pg`); a biblioteca de login e o
// banco (PGlite) são os reais.
const wiring = vi.hoisted(() => ({ auth: undefined as unknown, headers: new Headers() }));
vi.mock('next/headers', () => ({ headers: async () => wiring.headers }));
vi.mock('@/lib/env', () => ({ env: { BETTER_AUTH_URL: 'http://localhost:3000' } }));
vi.mock('@/lib/auth/auth', () => ({
  get auth() {
    return wiring.auth;
  },
}));
// O formulário não é desenhado aqui, e o import dele puxaria o barrel do banco.
vi.mock('@/app/login/login-form', () => ({ LoginForm: () => null }));

const BASE_URL = 'http://localhost:3000';
const DAY_MS = 86_400_000;
const SESSION_COOKIE = 'better-auth.session_token=';

let testDb: TestDb;
let auth: ReturnType<typeof createAuth>;
let ownerId: string;
let cookie: string;
let loginSetCookie = '';
let linkUrl = '';

function sessionSetCookie(response: Response): string | undefined {
  return response.headers.getSetCookie().find((value) => value.startsWith(SESSION_COOKIE));
}

/** A chamada que o navegador faz (`SessionRefresh`) para renovar a sessão; o route handler repassa à biblioteca. */
function browserRenewal(headers: Record<string, string>): Promise<Response> {
  return auth.handler(new Request(`${BASE_URL}${SESSION_REFRESH_PATH}`, { headers }));
}

async function sessionExpiry(): Promise<number> {
  const [row] = await testDb.db.select({ expiresAt: session.expiresAt }).from(session);
  return row.expiresAt.getTime();
}

function allRows() {
  const { db } = testDb;
  return Promise.all([
    db.select().from(user),
    db.select().from(session),
    db.select().from(account),
    db.select().from(verification),
  ]);
}

beforeAll(async () => {
  testDb = await createTestDb();
  auth = createAuth({
    db: testDb.db,
    secret: 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres',
    baseURL: BASE_URL,
    sendMagicLink: async ({ url }) => {
      linkUrl = url;
    },
  });
  wiring.auth = auth;
  ownerId = (await createUser(testDb.db, { email: 'dono@exemplo.com' })).id;
  await auth.api.signInMagicLink({ body: { email: 'dono@exemplo.com' }, headers: new Headers() });
  loginSetCookie = sessionSetCookie(await auth.handler(new Request(linkUrl))) ?? '';
  cookie = loginSetCookie.split(';')[0];
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

describe('renovação da sessão', () => {
  // Sessão com 5 dias restantes, como as abertas quando o prazo era de 7: a renovação diária da biblioteca está vencida.
  beforeEach(async () => {
    await testDb.db.update(session).set({ expiresAt: new Date(Date.now() + 5 * DAY_MS) });
    wiring.headers = new Headers({ cookie });
  });

  it('o login já entrega o cookie de 90 dias', () => {
    expect(loginSetCookie).toContain('Max-Age=7776000');
  });

  it('abrir uma tela protegida não gasta a renovação: o navegador ainda recebe o cookie de 90 dias', async () => {
    const before = await sessionExpiry();

    await expect(requireUser()).resolves.toEqual({ userId: ownerId });
    const afterScreen = await sessionExpiry();
    const response = await browserRenewal({ cookie });

    expect(sessionSetCookie(response) ?? '').toContain('Max-Age=7776000');
    expect(afterScreen).toBe(before);
    expect(await sessionExpiry()).toBeGreaterThan(Date.now() + 89 * DAY_MS);
  });

  it('a tela de login, ao mandar para dentro quem já entrou, também não gasta a renovação', async () => {
    const before = await sessionExpiry();

    await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;\w+;\/hoje;/),
    });

    expect(await sessionExpiry()).toBe(before);
  });

  // A chamada sai do layout raiz, então também acontece em `/login`, sem sessão.
  it('sem cookie de sessão, a chamada de renovação não grava cookie nem muda o banco', async () => {
    const before = await allRows();

    const response = await browserRenewal({});

    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await allRows()).toEqual(before);
  });
});
