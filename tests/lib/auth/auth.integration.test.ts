import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { count, eq } from 'drizzle-orm';
import { createAuth } from '@/lib/auth/createAuth';
import { createUser } from '@/lib/auth/createUser';
import { requestMagicLink } from '@/lib/auth/requestMagicLink';
import type { MagicLinkOutcome } from '@/lib/auth/requestMagicLink';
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

async function listVerifications(): Promise<{ identifier: string; value: string }[]> {
  return testDb.db.select({ identifier: verification.identifier, value: verification.value }).from(verification);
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

  it('grava só o hash do token em verification: o token do link não aparece e o prefixo magic-link: permanece', async () => {
    const before = new Set((await listVerifications()).map((row) => row.identifier));

    const link = await requestLink(OWNER_EMAIL);

    const token = new URL(link.url).searchParams.get('token') ?? '';
    const stored = await listVerifications();
    expect(token).not.toBe('');
    // Nem `identifier` nem `value` de nenhuma linha guardam o token que foi para o e-mail.
    for (const row of stored) {
      expect(row.identifier).not.toContain(token);
      expect(row.value).not.toContain(token);
    }
    // `requestMagicLink` conta os links ativos por este prefixo: com o hash ele precisa continuar lá.
    const created = stored.filter((row) => !before.has(row.identifier));
    expect(created).toHaveLength(1);
    expect(created[0].identifier).toMatch(/^magic-link:/);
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

    expect(response.status).toBe(400);
    const body: unknown = await response.json();
    expect(body).toMatchObject({ code: 'EMAIL_PASSWORD_SIGN_UP_DISABLED' });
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

describe('guard do pedido de link sobre a biblioteca real', () => {
  // O arquivo compartilha o banco: sem limpar, os links que sobraram dos testes acima contariam no limite.
  beforeEach(async () => {
    await testDb.db.delete(verification);
  });

  /** Mesmo caminho da Server Action: o guard decide e, só então, a biblioteca grava o token e "envia". */
  function ask(): Promise<MagicLinkOutcome> {
    return requestMagicLink(
      {
        db: testDb.db,
        signInMagicLink: async ({ email, callbackURL }) => {
          await auth.api.signInMagicLink({
            body: { email, callbackURL, errorCallbackURL: '/login' },
            headers: new Headers(),
          });
        },
      },
      { email: OWNER_EMAIL, callbackURL: '/rotina' },
    );
  }

  it('3 pedidos enviam, o 4º é barrado e abrir um link libera uma vaga', async () => {
    const sentBefore = sentLinks.length;

    const outcomes = [await ask(), await ask(), await ask(), await ask()];

    expect(outcomes).toEqual(['sent', 'sent', 'sent', 'throttled']);
    expect(sentLinks).toHaveLength(sentBefore + 3);

    await openLink(sentLinks[sentBefore].url);

    expect(await ask()).toBe('sent');
  });

  it('o link gravado vale 5 minutos (o texto do e-mail e a janela do limite dependem disso)', async () => {
    await ask();

    const [row] = await testDb.db.select({ expiresAt: verification.expiresAt }).from(verification);

    const remainingMs = row.expiresAt.getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(4.5 * 60_000);
    expect(remainingMs).toBeLessThanOrEqual(5 * 60_000);
  });
});
