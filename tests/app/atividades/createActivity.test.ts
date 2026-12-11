import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { redirect } from 'next/navigation';
import { createActivity } from '@/app/atividades/actions';
import { listActivitiesWithSteps } from '@/lib/activities/queries';
import type { ModelReply, ProposalRequester } from '@/lib/ai/proposeActivityPlan';
import * as schema from '@/lib/db/schema';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (sessão, cache do Next, conexão e a chamada à IA); o schema Zod, a leitura da
// resposta, as consultas e o banco (PGlite) são os reais.
const wiring = vi.hoisted(() => ({
  db: undefined as unknown,
  requireUser: vi.fn<() => Promise<{ userId: string }>>(),
  revalidatePath: vi.fn<(path: string) => void>(),
  getProposalRequester: vi.fn<() => ProposalRequester | null>(),
}));
vi.mock('next/cache', () => ({ revalidatePath: wiring.revalidatePath }));
vi.mock('@/lib/auth', () => ({ requireUser: wiring.requireUser }));
vi.mock('@/lib/db', () => ({
  get db() {
    return wiring.db;
  },
}));
// O módulo real lê o ambiente e cria o cliente da Anthropic: nenhum teste chega a ele.
vi.mock('@/lib/ai/client', () => ({ getProposalRequester: wiring.getProposalRequester }));

// Frases fixadas de propósito: o teste prende o que a pessoa lê.
const SAVE_ERROR = 'Não foi possível salvar a atividade agora. Tente de novo.';
const SAVE_LOG_PREFIX = '[atividades] falha ao gravar a atividade:';

const FORM = {
  title: 'Estudar para a prova de cálculo',
  description: 'Limites e derivadas',
  category: 'academico',
  clientLabel: '',
  deadline: '2026-12-20',
};

const AI_REPLY: ModelReply = {
  kind: 'text',
  text: JSON.stringify({
    steps: [
      { title: 'Revisar limites', estimated_minutes: 90, difficulty: 'media', confidence: 'alta' },
      { title: 'Resolver a lista', estimated_minutes: 120, difficulty: 'pesada', confidence: 'baixa' },
    ],
    justification: 'Revisão antes da lista; a descrição é curta.',
  }),
};

const failingApi: ProposalRequester = async () => ({ kind: 'error', detail: 'HTTP 500' });
const requester = vi.fn<ProposalRequester>();

/** O sucesso da action é um redirect do Next, que chega como exceção com este `digest`. */
function redirectTo(path: string): { digest: string } {
  return { digest: expect.stringContaining(`;${path};`) };
}

let testDb: TestDb;
let sessionUserId: string;
let otherUserId: string;

beforeAll(async () => {
  testDb = await createTestDb();
  sessionUserId = await seedUser(testDb.db, 'dono@exemplo.com');
  otherUserId = await seedUser(testDb.db, 'outro@exemplo.com');
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  wiring.db = testDb.db;
  wiring.requireUser.mockReset().mockResolvedValue({ userId: sessionUserId });
  wiring.revalidatePath.mockReset();
  requester.mockReset().mockResolvedValue(AI_REPLY);
  wiring.getProposalRequester.mockReset().mockReturnValue(requester);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await testDb.db.delete(schema.activities); // as etapas vão junto (cascata)
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createActivity (Server Action do cadastro)', () => {
  // O payload inválido sem sessão fixa a ordem: `requireUser` vem antes até da validação.
  it.each([
    ['cadastro válido', FORM],
    ['payload inválido', {}],
  ])('sem sessão (%s): o redirect de requireUser propaga, sem IA e sem gravar', async (_case, payload) => {
    wiring.requireUser.mockImplementation(async () => redirect('/login'));

    await expect(createActivity(payload)).rejects.toMatchObject(redirectTo('/login'));

    expect(requester).not.toHaveBeenCalled();
    expect(await testDb.db.select().from(schema.activities)).toEqual([]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ['título em branco', { ...FORM, title: '   ' }, 'Informe o título.'],
    ['sem título', { category: 'estudo' }, 'Informe o título.'],
    ['não é um objeto', 'Estudar', 'Atividade inválida.'],
  ])('payload inválido (%s): é recusado antes da IA e do banco', async (_case, payload, message) => {
    expect(await createActivity(payload)).toEqual({ ok: false, message });

    expect(requester).not.toHaveBeenCalled();
    expect(await testDb.db.select().from(schema.activities)).toEqual([]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('com a proposta da IA: grava atividade e etapas do usuário da sessão e redireciona para a revisão', async () => {
    const thrown = await createActivity(FORM).catch((error: unknown) => error);

    const saved = await listActivitiesWithSteps(testDb.db, sessionUserId);
    expect(saved).toHaveLength(1);
    const [activity] = saved;
    expect(activity).toMatchObject({
      title: 'Estudar para a prova de cálculo',
      description: 'Limites e derivadas',
      category: 'academico',
      clientLabel: null,
      deadline: '2026-12-20',
      priority: 'media',
      status: 'ativo',
      aiJustification: 'Revisão antes da lista; a descrição é curta.',
    });
    // Nada nasce aprovado: só o dono aprova.
    expect(activity.steps).toMatchObject([
      { title: 'Revisar limites', estimatedMinutes: 90, difficulty: 'media', confidence: 'alta', approvedAt: null },
      { title: 'Resolver a lista', estimatedMinutes: 120, difficulty: 'pesada', confidence: 'baixa', approvedAt: null },
    ]);
    expect(thrown).toMatchObject(redirectTo(`/atividades/${activity.id}`));
    expect(wiring.revalidatePath.mock.calls).toEqual([['/atividades']]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('a IA recebe só título, descrição e categoria: nunca o prazo nem o nome do cliente', async () => {
    const payload = { ...FORM, category: 'cliente', clientLabel: 'Padaria Sol' };

    await expect(createActivity(payload)).rejects.toMatchObject({ digest: expect.any(String) });

    expect(requester.mock.calls).toEqual([
      [{ title: FORM.title, description: FORM.description, category: 'cliente' }],
    ]);
    const [activity] = await listActivitiesWithSteps(testDb.db, sessionUserId);
    expect(activity).toMatchObject({ clientLabel: 'Padaria Sol', deadline: '2026-12-20' });
  });

  it.each([
    ['sem chave', null, 'sem chave da API'],
    ['a API falha', failingApi, 'erro da API (HTTP 500)'],
  ])('%s: o cadastro não trava, nasce uma etapa sinalizada e o log leva só o motivo', async (_case, ai, reason) => {
    wiring.getProposalRequester.mockReturnValue(ai);

    const thrown = await createActivity(FORM).catch((error: unknown) => error);

    const [activity] = await listActivitiesWithSteps(testDb.db, sessionUserId);
    expect(thrown).toMatchObject(redirectTo(`/atividades/${activity.id}`));
    expect(activity.aiJustification).toBeNull();
    expect(activity.steps).toMatchObject([
      { title: FORM.title, estimatedMinutes: null, confidence: null, approvedAt: null, needsClarification: true },
    ]);
    expect(vi.mocked(console.warn).mock.calls).toEqual([[`[atividades] proposta manual: ${reason}`]]);
  });

  it('o userId vem só da sessão: `userId` e `user_id` forjados no payload são ignorados', async () => {
    const forged = { ...FORM, userId: otherUserId, user_id: otherUserId };

    await expect(createActivity(forged)).rejects.toMatchObject({ digest: expect.any(String) });

    const mine = await listActivitiesWithSteps(testDb.db, sessionUserId);
    expect(mine).toHaveLength(1);
    expect(mine[0].steps).toHaveLength(2);
    expect(await listActivitiesWithSteps(testDb.db, otherUserId)).toEqual([]);
  });

  it('banco fora do ar: devolve a frase sem lançar, registra só o nome do erro e não revalida', async () => {
    const closed = new PGlite();
    await closed.close();
    wiring.db = drizzle({ client: closed, schema });

    expect(await createActivity(FORM)).toEqual({ ok: false, message: SAVE_ERROR });

    expect(vi.mocked(console.error).mock.calls).toEqual([[SAVE_LOG_PREFIX, 'Error']]);
    expect(wiring.revalidatePath).not.toHaveBeenCalled();
  });

  it('gravação recusada pelo banco: o log traz nome e código, nunca a mensagem com o texto da atividade', async () => {
    // Um id de sessão sem usuário viola a chave estrangeira no banco de verdade (o erro embute SQL e parâmetros).
    wiring.requireUser.mockResolvedValue({ userId: '00000000-0000-4000-8000-000000000000' });

    expect(await createActivity(FORM)).toEqual({ ok: false, message: SAVE_ERROR });

    // A saída inteira é fixada: nada além do prefixo, do nome e do código.
    expect(vi.mocked(console.error).mock.calls).toEqual([[SAVE_LOG_PREFIX, 'Error (23503)']]);
  });
});
