import { format } from 'node:util';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuth } from '@/lib/auth/createAuth';
import { createUser } from '@/lib/auth/createUser';
import * as schema from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const BASE_URL = 'http://localhost:3000';
// O mesmo segredo nas duas instâncias: o cookie assinado por uma é aceito pela outra.
const SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres';
const SESSION_COOKIE = 'better-auth.session_token=';

let testDb: TestDb;
let deadPool: Pool;
// Sobre o PGlite: gera o cookie de sessão válido e carrega o `logger` configurado.
let auth: ReturnType<typeof createAuth>;
// Sobre um `pg` que recusa a conexão (o banco fora do ar).
let authWithoutDb: ReturnType<typeof createAuth>;
let cookie = '';
let rawToken = '';
let linkUrl = '';

beforeAll(async () => {
  testDb = await createTestDb();
  auth = createAuth({
    db: testDb.db,
    secret: SECRET,
    baseURL: BASE_URL,
    sendMagicLink: async ({ url }) => {
      linkUrl = url;
    },
  });
  await createUser(testDb.db, { email: 'dono@exemplo.com' });
  await auth.api.signInMagicLink({ body: { email: 'dono@exemplo.com' }, headers: new Headers() });
  const opened = await auth.handler(new Request(linkUrl));
  cookie = opened.headers.getSetCookie().find((value) => value.startsWith(SESSION_COOKIE))?.split(';')[0] ?? '';
  // O valor do cookie é `<token>.<assinatura>`, com a assinatura em base64 (e o conjunto codificado na URL).
  rawToken = decodeURIComponent(cookie.slice(SESSION_COOKIE.length)).split('.')[0];

  // Porta 1: nada escuta, a conexão é recusada. O ouvinte de 'error' evita derrubar o processo do teste.
  deadPool = new Pool({
    host: '127.0.0.1',
    port: 1,
    user: 'postgres',
    password: 'senha-de-teste',
    database: 'cadence',
    connectionTimeoutMillis: 3000,
  });
  deadPool.on('error', () => {});
  authWithoutDb = createAuth({
    db: drizzle({ client: deadPool, schema }),
    secret: SECRET,
    baseURL: BASE_URL,
    sendMagicLink: async () => {},
  });
}, 60_000);

afterAll(async () => {
  await deadPool.end();
  await testDb.close();
});

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Cada chamada ao console como o Node a imprimiria: os objetos passados entram com todas as propriedades. */
function printedLines(): string[] {
  return [console.error, console.warn, console.log].flatMap((method) =>
    vi.mocked(method).mock.calls.map((args) => format(...args)),
  );
}

describe('log da biblioteca com o banco fora do ar', () => {
  it('a leitura da sessão falha e o log não traz token, consulta, parâmetros nem endereço do banco', async () => {
    const response = await authWithoutDb.handler(
      new Request(`${BASE_URL}/api/auth/get-session`, { headers: { cookie } }),
    );

    const lines = printedLines();
    const output = lines.join('\n');
    expect(rawToken).not.toBe('');
    expect(response.status).toBe(500);
    // Sem nenhuma linha, as ausências abaixo não provariam nada.
    expect(lines.length).toBeGreaterThan(0);
    expect(output).not.toContain(rawToken);
    expect(output).not.toContain('params');
    expect(output).not.toContain('$1');
    expect(output).not.toContain('127.0.0.1');
  }, 15_000);
});

describe('filtro do logger da biblioteca', () => {
  /** Como o Drizzle embrulha o erro do `pg`: consulta e parâmetros na mensagem, motivo (com o endereço) no `cause`. */
  function queryError(): Error {
    const refused = Object.assign(new Error('connect ECONNREFUSED 10.0.0.5:5432'), { code: 'ECONNREFUSED' });
    return new Error('Failed query: select * from "session" where "token" = $1\nparams: token-cru', { cause: refused });
  }

  it('erro vira só nome e código, também quando é o primeiro argumento (a biblioteca chama logger.error(e))', () => {
    auth.options.logger.log('error', 'INTERNAL_SERVER_ERROR', queryError());
    auth.options.logger.log('error', queryError());

    expect(console.error).toHaveBeenNthCalledWith(1, '[auth]', 'INTERNAL_SERVER_ERROR', 'Error (ECONNREFUSED)');
    expect(console.error).toHaveBeenNthCalledWith(2, '[auth]', 'Error (ECONNREFUSED)');
  });

  it('objeto fica de fora, texto e número passam, e o nível escolhe o método do console', () => {
    auth.options.logger.log('warn', 'Invalid id token', { provider: 'github', token: 'token-cru' });
    auth.options.logger.log('info', 'tentativas', 3, ['token-cru']);

    expect(console.warn).toHaveBeenCalledExactlyOnceWith('[auth]', 'Invalid id token', '[objeto omitido]');
    expect(console.log).toHaveBeenCalledExactlyOnceWith('[auth]', 'tentativas', 3, '[objeto omitido]');
    expect(console.error).not.toHaveBeenCalled();
  });
});
