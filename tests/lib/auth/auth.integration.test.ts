import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { count, eq } from 'drizzle-orm';
import { createAuth } from '@/lib/auth/createAuth';
import { createUser } from '@/lib/auth/createUser';
import { session, user, verification } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const BASE_URL = 'http://localhost:3000';
const OWNER_EMAIL = 'dono@exemplo.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface SentLink {
  email: string;
  url: string;
}

const sentLinks: SentLink[] = [];
let testDb: TestDb;
let auth: ReturnType<typeof createAuth>;
let ownerId: string;

beforeAll(async () => {
  testDb = await createTestDb();
  auth = createAuth({
    db: testDb.db,
    secret: 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres',
    baseURL: BASE_URL,
    sendMagicLink: async (message) => {
      sentLinks.push(message);
    },
  });
  ownerId = (await createUser(testDb.db, { email: OWNER_EMAIL, name: 'Dono' })).id;
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

/** Pede o link pela API de servidor (o mesmo caminho do Server Action) e devolve o que seria enviado. */
async function requestLink(email: string): Promise<SentLink> {
  const before = sentLinks.length;
  await auth.api.signInMagicLink({
    body: { email, callbackURL: '/rotina', errorCallbackURL: '/login' },
    headers: new Headers(),
  });
  expect(sentLinks).toHaveLength(before + 1);
  return sentLinks[before];
}

/** Abre o link como o navegador faria, pelo roteador HTTP da biblioteca. */
function openLink(url: string): Promise<Response> {
  return auth.handler(new Request(url));
}

function redirectTarget(response: Response): URL {
  return new URL(response.headers.get('location') ?? '', BASE_URL);
}

async function countUsers(): Promise<number> {
  const [row] = await testDb.db.select({ total: count() }).from(user);
  return row.total;
}

async function countSessions(): Promise<number> {
  const [row] = await testDb.db.select({ total: count() }).from(session);
  return row.total;
}

describe('login por link mágico (Better Auth + Drizzle + PGlite)', () => {
  it('pedido para o usuário existente envia um link de verificação com token', async () => {
    const link = await requestLink(OWNER_EMAIL);

    const url = new URL(link.url);
    expect(link.email).toBe(OWNER_EMAIL);
    expect(url.pathname).toBe('/api/auth/magic-link/verify');
    expect(url.searchParams.get('token')).toBeTruthy();
    // `requestMagicLink` conta os links ativos por este prefixo em `verification.identifier`.
    const rows = await testDb.db.select({ identifier: verification.identifier }).from(verification);
    expect(rows.some((row) => row.identifier.startsWith('magic-link:'))).toBe(true);
  });

  it('abrir o link cria a sessão (cookie) e redireciona para o callbackURL', async () => {
    const link = await requestLink(OWNER_EMAIL);

    const response = await openLink(link.url);

    expect(response.status).toBe(302);
    expect(redirectTarget(response).pathname).toBe('/rotina');
    expect(response.headers.get('set-cookie')).toContain('better-auth.session_token=');
  });

  it('o token é de uso único: a segunda abertura cai em /login?error=INVALID_TOKEN', async () => {
    const link = await requestLink(OWNER_EMAIL);
    await openLink(link.url);

    const second = await openLink(link.url);

    const target = redirectTarget(second);
    expect(target.pathname).toBe('/login');
    expect(target.searchParams.get('error')).toBe('INVALID_TOKEN');
  });

  it('e-mail desconhecido: a biblioteca envia o link mesmo assim, mas a verificação recusa', async () => {
    const usersBefore = await countUsers();
    const sessionsBefore = await countSessions();
    const link = await requestLink('estranho@exemplo.com');

    const response = await openLink(link.url);

    const target = redirectTarget(response);
    expect(target.pathname).toBe('/login');
    expect(target.searchParams.get('error')).toBe('new_user_signup_disabled');
    expect(response.headers.get('set-cookie') ?? '').not.toContain('session_token');
    expect(await countUsers()).toBe(usersBefore);
    expect(await countSessions()).toBe(sessionsBefore);
  });

  it('o POST HTTP /api/auth/sign-in/magic-link está desabilitado (404) e nada é enviado', async () => {
    const sentBefore = sentLinks.length;

    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/sign-in/magic-link`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL },
        body: JSON.stringify({ email: OWNER_EMAIL, callbackURL: '/rotina' }),
      }),
    );

    expect(response.status).toBe(404);
    expect(sentLinks).toHaveLength(sentBefore);
  });

  it('cadastro público desligado: POST /api/auth/sign-up/email não cria usuário', async () => {
    const usersBefore = await countUsers();

    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL },
        body: JSON.stringify({ email: 'invasor@exemplo.com', password: 'senha-com-mais-de-oito', name: 'Invasor' }),
      }),
    );

    expect(response.ok).toBe(false);
    expect(await countUsers()).toBe(usersBefore);
  });

  it('os ids são uuid e a sessão aponta para o usuário', async () => {
    const link = await requestLink(OWNER_EMAIL);
    await openLink(link.url);

    const rows = await testDb.db
      .select({ id: session.id, userId: session.userId })
      .from(session)
      .where(eq(session.userId, ownerId));

    expect(ownerId).toMatch(UUID);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].id).toMatch(UUID);
    expect(rows[0].userId).toBe(ownerId);
  });
});
