import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createUser } from '@/lib/auth/createUser';
import { MAX_ACTIVE_LINKS, requestMagicLink } from '@/lib/auth/requestMagicLink';
import { verification } from '@/lib/db/schema';
import { createTestDb } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

const NOW = new Date('2026-11-27T12:00:00Z');
const OWNER = 'dono@exemplo.com';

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

describe('requestMagicLink', () => {
  it('e-mail desconhecido: não envia e devolve unknown-email', async () => {
    const { outcome, calls } = await request('estranho@exemplo.com');

    expect(outcome).toBe('unknown-email');
    expect(calls).toEqual([]);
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
});
