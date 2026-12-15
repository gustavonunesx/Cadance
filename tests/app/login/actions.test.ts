import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { createAuth } from '@/lib/auth/createAuth';
import { createUser } from '@/lib/auth/createUser';
import * as schema from '@/lib/db/schema';
import { requestLoginLink } from '@/app/login/actions';
import type { LoginState } from '@/app/login/actions';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras do Next e do ambiente são trocadas; o banco (PGlite), o guard e a biblioteca de login são os reais.
const wiring = vi.hoisted(() => ({ db: undefined as unknown, auth: undefined as unknown }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/env', () => ({ env: { BETTER_AUTH_URL: 'http://localhost:3000' } }));
vi.mock('@/lib/db', () => ({
  get db() {
    return wiring.db;
  },
}));
vi.mock('@/lib/auth', () => ({
  get auth() {
    return wiring.auth;
  },
}));

const OWNER = 'dono@exemplo.com';
const IDLE: LoginState = { status: 'idle' };
const SENT: LoginState = { status: 'sent' };

const mails: { email: string; url: string }[] = [];
let sendFails = false;
let testDb: TestDb;
let printed: string[] = [];

function form(email: string, next?: string): FormData {
  const data = new FormData();
  data.set('email', email);
  if (next !== undefined) data.set('next', next);
  return data;
}

function callbackOf(link: { url: string }): string | null {
  return new URL(link.url).searchParams.get('callbackURL');
}

beforeAll(async () => {
  testDb = await createTestDb();
  wiring.auth = createAuth({
    db: testDb.db,
    secret: 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres',
    baseURL: 'http://localhost:3000',
    sendMagicLink: async (message) => {
      if (sendFails) throw new Error('Falha ao enviar o e-mail de login (validation_error).');
      mails.push(message);
    },
  });
  await createUser(testDb.db, { email: OWNER });
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  wiring.db = testDb.db;
  mails.length = 0;
  printed = [];
  sendFails = false;
  // Tudo o que for para o console (inclusive pela biblioteca) é capturado: os testes fixam a saída inteira.
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      printed.push(args.map(String).join(' '));
    });
  }
  await testDb.db.delete(schema.verification);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('requestLoginLink (única Server Action pública)', () => {
  it('e-mail inválido: pede o formato certo, sem enviar nada nem registrar log', async () => {
    const result = await requestLoginLink(IDLE, form('nao-e-email'));

    expect(result).toEqual({ status: 'invalid', message: 'Informe um e-mail válido.' });
    expect(mails).toEqual([]);
    expect(printed).toEqual([]);
  });

  it('usuário: envia o link e responde "sent"', async () => {
    const result = await requestLoginLink(IDLE, form(OWNER));

    expect(result).toEqual(SENT);
    expect(mails).toHaveLength(1);
    expect(mails[0].email).toBe(OWNER);
    expect(printed).toEqual([]);
  });

  it('e-mail desconhecido: a resposta é idêntica à do usuário, nada é enviado e o log só traz o motivo', async () => {
    const result = await requestLoginLink(IDLE, form('estranho@exemplo.com'));

    expect(result).toEqual(SENT);
    expect(mails).toEqual([]);
    expect(printed).toEqual(['[login] pedido de link não enviado: unknown-email']);
  });

  it('no limite de links ativos: a resposta continua "sent" e o 4º pedido não envia', async () => {
    const results: LoginState[] = [];
    for (let attempt = 0; attempt < 4; attempt++) results.push(await requestLoginLink(IDLE, form(OWNER)));

    expect(results).toEqual([SENT, SENT, SENT, SENT]);
    expect(mails).toHaveLength(3);
    expect(printed).toEqual(['[login] pedido de link não enviado: throttled']);
  });

  it('o destino do link passa por safeRedirectPath: `next` malicioso vira /rotina, o válido é preservado', async () => {
    await requestLoginLink(IDLE, form(OWNER, '//evil.com/x'));
    await requestLoginLink(IDLE, form(OWNER, '/rotina?semana=2'));
    await requestLoginLink(IDLE, form(OWNER, 'https://evil.com'));

    expect(mails.map(callbackOf)).toEqual(['/rotina', '/rotina?semana=2', '/rotina']);
  });

  it('falha no envio: a resposta é a mesma e o log não traz e-mail, token nem URL', async () => {
    sendFails = true;

    const result = await requestLoginLink(IDLE, form(OWNER));

    expect(result).toEqual(SENT);
    expect(printed).toEqual(['[login] falha ao pedir o link: Error']);
  });

  it('banco fora do ar: a resposta é a mesma e o log não traz a consulta nem os parâmetros', async () => {
    // Com o banco fechado o Drizzle lança com a consulta e `params:` (o e-mail) na mensagem do erro.
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    const result = await requestLoginLink(IDLE, form(OWNER));

    expect(result).toEqual(SENT);
    expect(mails).toEqual([]);
    expect(printed).toEqual(['[login] falha ao pedir o link: Error']);
  });

  it('erro do banco com código (sem as migrations): o log traz o código, sem a consulta nem os parâmetros', async () => {
    const empty = new PGlite();
    wiring.db = drizzle({ client: empty, schema });

    const result = await requestLoginLink(IDLE, form(OWNER));

    expect(result).toEqual(SENT);
    expect(mails).toEqual([]);
    expect(printed).toEqual(['[login] falha ao pedir o link: Error (42P01)']);
    await empty.close();
  });
});
