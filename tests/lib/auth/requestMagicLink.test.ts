import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUser } from '@/lib/auth/createUser';
import { MAX_ACTIVE_LINKS, requestMagicLink } from '@/lib/auth/requestMagicLink';
import type { MagicLinkOutcome } from '@/lib/auth/requestMagicLink';
import { verification } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const NOW = new Date('2026-11-27T12:00:00Z');
const OWNER = 'dono@exemplo.com';
// A reserva da vaga começa com `magic-link:` de propósito: é isso que a faz entrar na contagem dos links ativos.
const RESERVATION_PREFIX = 'magic-link:reservation:';
const RELEASE_FAILURE_LOG = '[login] falha ao liberar a reserva do link:';

interface SignInCall {
  email: string;
  callbackURL: string;
}

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb();
  await createUser(testDb.db, { email: OWNER });
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  await testDb.db.delete(verification);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Insere `count` links no formato que o plugin grava (`magic-link:<token>`), expirando em `expiresAt`. */
async function seedLinks(count: number, expiresAt: Date): Promise<void> {
  for (let index = 0; index < count; index++) {
    await testDb.db
      .insert(verification)
      .values({ identifier: `magic-link:token-${index}`, value: '{}', expiresAt });
  }
}

async function request(email: string): Promise<{ outcome: string; calls: SignInCall[] }> {
  const calls: SignInCall[] = [];
  const outcome = await requestMagicLink(
    {
      db: testDb.db,
      signInMagicLink: async (call) => {
        calls.push(call);
      },
      now: () => NOW,
    },
    { email, callbackURL: '/rotina' },
  );
  return { outcome, calls };
}

const inOneMinute = new Date(NOW.getTime() + 60_000);
const inFiveMinutes = new Date(NOW.getTime() + 5 * 60_000);

/** Pedido com o `signInMagicLink` dado (o `request` acima usa um que só registra a chamada). */
function requestWith(signInMagicLink: (call: SignInCall) => Promise<void>): Promise<MagicLinkOutcome> {
  return requestMagicLink({ db: testDb.db, signInMagicLink, now: () => NOW }, { email: OWNER, callbackURL: '/rotina' });
}

async function listIdentifiers(): Promise<string[]> {
  const rows = await testDb.db.select({ identifier: verification.identifier }).from(verification);
  return rows.map((row) => row.identifier);
}

/** As reservas de vaga que estão em `verification` neste instante. */
async function listReservations(): Promise<string[]> {
  return (await listIdentifiers()).filter((identifier) => identifier.startsWith(RESERVATION_PREFIX));
}

/** Faz o `DELETE` falhar como o Drizzle falharia: SQL e parâmetros na mensagem, o código do driver em `cause`. */
function failDeletes(): void {
  const failure = new Error(
    `Failed query: delete from "verification" where "identifier" = $1\nparams: ${RESERVATION_PREFIX}abc`,
    { cause: Object.assign(new Error('terminating connection due to administrator command'), { code: '57P01' }) },
  );
  vi.spyOn(testDb.db, 'delete').mockImplementation(() => ({ where: () => Promise.reject(failure) }) as never);
}

describe('requestMagicLink', () => {
  it('e-mail desconhecido: não envia e devolve unknown-email', async () => {
    const { outcome, calls } = await request('estranho@exemplo.com');

    expect(outcome).toBe('unknown-email');
    expect(calls).toEqual([]);
    // Nem a reserva da vaga: quem pede com e-mail que não existe não grava nada no banco.
    expect(await listIdentifiers()).toEqual([]);
  });

  it('e-mail do usuário: envia uma vez e devolve sent', async () => {
    const { outcome, calls } = await request(OWNER);

    expect(outcome).toBe('sent');
    expect(calls).toEqual([{ email: OWNER, callbackURL: '/rotina' }]);
  });

  it('com um link a menos que o limite ainda envia', async () => {
    await seedLinks(MAX_ACTIVE_LINKS - 1, inOneMinute);

    expect((await request(OWNER)).outcome).toBe('sent');
  });

  it('no limite de links ativos recusa e não envia', async () => {
    await seedLinks(MAX_ACTIVE_LINKS, inOneMinute);

    const { outcome, calls } = await request(OWNER);

    expect(outcome).toBe('throttled');
    expect(calls).toEqual([]);
  });

  it('links expirados não contam para o limite', async () => {
    await seedLinks(MAX_ACTIVE_LINKS, new Date(NOW.getTime() - 1));

    expect((await request(OWNER)).outcome).toBe('sent');
  });

  it('link que expira neste mesmo instante já não conta', async () => {
    await seedLinks(MAX_ACTIVE_LINKS, NOW);

    expect((await request(OWNER)).outcome).toBe('sent');
  });

  it('só conta links de login: outras linhas de verification não entram no limite', async () => {
    await seedLinks(MAX_ACTIVE_LINKS - 1, inOneMinute);
    await testDb.db.insert(verification).values({ identifier: 'reset-password:abc', value: '{}', expiresAt: inOneMinute });

    expect((await request(OWNER)).outcome).toBe('sent');
  });

  it('se o envio falhar, a falha sobe para quem chamou (a Server Action decide o que mostrar)', async () => {
    await expect(
      requestMagicLink(
        {
          db: testDb.db,
          signInMagicLink: async () => {
            throw new Error('provedor fora do ar');
          },
          now: () => NOW,
        },
        { email: OWNER, callbackURL: '/rotina' },
      ),
    ).rejects.toThrow('provedor fora do ar');
  });

  it('25 pedidos de uma vez não passam do limite: enviam e gravam no máximo MAX_ACTIVE_LINKS links', async () => {
    const calls: SignInCall[] = [];
    let issued = 0;
    // Como a biblioteca: grava a linha real do link (5 min) e só então manda o e-mail.
    const signInLikeTheLibrary = async (call: SignInCall): Promise<void> => {
      await testDb.db
        .insert(verification)
        .values({ identifier: `magic-link:token-${issued++}`, value: '{}', expiresAt: inFiveMinutes });
      calls.push(call);
    };

    await Promise.all(Array.from({ length: 25 }, () => requestWith(signInLikeTheLibrary)));

    const links = (await listIdentifiers()).filter((identifier) => !identifier.startsWith(RESERVATION_PREFIX));
    expect(calls.length).toBeLessThanOrEqual(MAX_ACTIVE_LINKS);
    expect(links.length).toBeLessThanOrEqual(MAX_ACTIVE_LINKS);
  });

  it('pedido em andamento conta no limite: o segundo, feito durante o envio do primeiro, é barrado', async () => {
    await seedLinks(MAX_ACTIVE_LINKS - 1, inOneMinute);
    const firstCalls: SignInCall[] = [];
    const secondRequests: { outcome: string; calls: SignInCall[] }[] = [];

    const firstOutcome = await requestWith(async (call) => {
      firstCalls.push(call);
      // O primeiro só reservou a vaga (a biblioteca ainda não gravou o link real): o segundo precisa contá-la.
      secondRequests.push(await request(OWNER));
    });

    expect(firstOutcome).toBe('sent');
    expect(firstCalls).toHaveLength(1);
    expect(secondRequests).toEqual([{ outcome: 'throttled', calls: [] }]);
  });

  it('depois de enviar, não sobra reserva de vaga', async () => {
    let reservedWhileSending: string[] = [];

    const outcome = await requestWith(async () => {
      reservedWhileSending = await listReservations();
    });

    expect(outcome).toBe('sent');
    // Sem esta linha, "não sobrou nenhuma reserva" valeria também para quem nunca reservou.
    expect(reservedWhileSending).toHaveLength(1);
    expect(await listReservations()).toEqual([]);
  });

  it('depois de barrar, não sobra reserva de vaga', async () => {
    await seedLinks(MAX_ACTIVE_LINKS, inOneMinute);

    expect((await request(OWNER)).outcome).toBe('throttled');

    expect(await listReservations()).toEqual([]);
  });

  it('se o envio falhar, não sobra reserva de vaga e a falha continua subindo', async () => {
    let reservedWhileSending: string[] = [];

    await expect(
      requestWith(async () => {
        reservedWhileSending = await listReservations();
        throw new Error('provedor fora do ar');
      }),
    ).rejects.toThrow('provedor fora do ar');

    expect(reservedWhileSending).toHaveLength(1);
    expect(await listReservations()).toEqual([]);
  });

  it('se apagar a reserva falhar, o resultado não muda e o log traz só o nome e o código do erro', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failDeletes();
    const calls: SignInCall[] = [];

    const outcome = await requestWith(async (call) => {
      calls.push(call);
    });

    expect(outcome).toBe('sent');
    expect(calls).toHaveLength(1);
    expect(vi.mocked(console.error).mock.calls).toEqual([[RELEASE_FAILURE_LOG, 'Error (57P01)']]);
  });

  it('se o envio e a limpeza falharem, a falha que sobe é a do envio', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failDeletes();

    await expect(
      requestWith(async () => {
        throw new Error('provedor fora do ar');
      }),
    ).rejects.toThrow('provedor fora do ar');
  });
});
