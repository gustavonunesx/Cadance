import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import HojePage from '@/app/hoje/page';
import * as schema from '@/lib/db/schema';
import type { Period } from '@/lib/scheduler';
import { seedActivity, seedStep } from '../../helpers/activityFixtures';
import { createTestDb, seedUser } from '../../helpers/testDb';
import type { TestDb } from '../../helpers/testDb';

// Só as fronteiras são trocadas (sessão e conexão); as consultas, o scheduler e os módulos puros são os reais.
const wiring = vi.hoisted(() => ({
  db: undefined as unknown,
  requireUser: vi.fn<() => Promise<{ userId: string }>>(),
}));
vi.mock('@/lib/auth', () => ({ requireUser: wiring.requireUser }));
vi.mock('@/lib/db', () => ({
  get db() {
    return wiring.db;
  },
}));
// O Vitest do projeto compila JSX no modo clássico (`React.createElement`) e as telas não importam `React`.
vi.stubGlobal('React', React);

/** 23h30 de segunda, 07/12/2026, em São Paulo (UTC-3). Em UTC já é terça, 08/12. */
const MONDAY_NIGHT_IN_SAO_PAULO = '2026-12-08T02:30:00Z';
const MONDAY = 1;
const TUESDAY = 2;

interface FreeHours {
  weekday: number;
  period: Period;
  hours: number;
}

let testDb: TestDb;
let ownerId: string;
let otherUserId: string;

/**
 * A página como o servidor a desenha, com o relógio na noite de segunda. Só o `Date` é trocado: o PGlite usa os
 * outros timers e travaria.
 */
async function renderToday(): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MONDAY_NIGHT_IN_SAO_PAULO);
  try {
    return renderToStaticMarkup(await HojePage());
  } finally {
    vi.useRealTimers();
  }
}

/** O texto que a pessoa lê: sem as marcas, com os espaços colapsados. */
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
}

async function seedFreeHours(userId: string, slots: FreeHours[]): Promise<void> {
  await testDb.db.insert(schema.availability).values(slots.map((slot) => ({ ...slot, userId })));
}

beforeAll(async () => {
  testDb = await createTestDb();
  ownerId = await seedUser(testDb.db, 'dono@exemplo.com');
  otherUserId = await seedUser(testDb.db, 'outro@exemplo.com');
}, 60_000);

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  wiring.db = testDb.db;
  wiring.requireUser.mockReset().mockResolvedValue({ userId: ownerId });
  await testDb.db.delete(schema.activities); // etapas e registros vão junto (cascata)
  await testDb.db.delete(schema.availability);
});

describe('página Hoje (Server Component, banco em memória)', () => {
  // `LONG_DATE` já usa o fuso do app, então o título não distingue o "hoje" da página: quem distingue é o plano, que
  // sai do dia que `HojePage` calcula (e das horas livres dele).
  it('às 23h30 de segunda em São Paulo (terça em UTC), o plano é o de segunda: horas livres e blocos', async () => {
    // Terça é a data em UTC: com "hoje" errado, a tarde de 3 h apareceria no lugar da manhã de 2 h.
    await seedFreeHours(ownerId, [
      { weekday: MONDAY, period: 'manha', hours: 2 },
      { weekday: TUESDAY, period: 'tarde', hours: 3 },
    ]);
    const activityId = await seedActivity(testDb.db, ownerId, { title: 'Cálculo II' });
    await seedStep(testDb.db, ownerId, activityId, { title: 'Lista 3', estimatedMinutes: 60 });

    const html = await renderToday();

    const text = textOf(html);
    expect(text).toContain('segunda-feira, 7 de dezembro');
    expect(text).toContain('Manhã');
    expect(text).toContain('Planejado 1h');
    expect(text).toContain('Livre 2h');
    expect(text).toContain('folga 1h');
    expect(text).toContain('Lista 3');
    expect(text).toContain('Cálculo II');
    expect(text).not.toContain('Tarde');
    expect(html).not.toContain('role="alert"'); // sem risco, nenhuma caixa de alerta
  });

  it('lê só a rotina e as atividades de quem está na sessão', async () => {
    await seedFreeHours(ownerId, [{ weekday: MONDAY, period: 'manha', hours: 2 }]);
    await seedFreeHours(otherUserId, [{ weekday: MONDAY, period: 'noite', hours: 5 }]);
    const ownActivity = await seedActivity(testDb.db, ownerId, { title: 'Cálculo II' });
    await seedStep(testDb.db, ownerId, ownActivity, { title: 'Lista 3' });
    const otherActivity = await seedActivity(testDb.db, otherUserId, { title: 'Atividade do outro' });
    await seedStep(testDb.db, otherUserId, otherActivity, { title: 'Etapa do outro' });

    const text = textOf(await renderToday());

    expect(text).toContain('Lista 3');
    expect(text).not.toContain('Atividade do outro');
    expect(text).not.toContain('Etapa do outro');
    expect(text).not.toContain('Noite');
  });

  it('o título vem primeiro, depois os alertas (inviabilidade primeiro) e só então o plano do dia', async () => {
    await seedFreeHours(ownerId, [{ weekday: MONDAY, period: 'manha', hours: 2 }]);
    // Prazo hoje, 5 h de trabalho e 1h36 de capacidade (2 h menos a folga de 20%): não fecha no prazo.
    const activityId = await seedActivity(testDb.db, ownerId, { title: 'Entrega do projeto', deadline: '2026-12-07' });
    await seedStep(testDb.db, ownerId, activityId, { title: 'Montar o relatório', estimatedMinutes: 300 });
    // Uma etapa só proposta, sem aprovação: o segundo alerta.
    await seedStep(testDb.db, ownerId, activityId, {
      title: 'Revisar',
      orderIndex: 1,
      estimatedMinutes: 30,
      approvedAt: null,
    });

    const html = await renderToday();

    const alerts = html.split('role="alert"').slice(1);
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toContain('Entrega do projeto');
    expect(alerts[0]).toContain('não fecha no prazo');
    expect(alerts[1]).toContain('1 etapa aguarda sua aprovação');
    // O título do dia ("Hoje") vem antes dos alertas, e os alertas antes de todo o plano ("Folga do dia" e os períodos).
    const firstAlert = html.indexOf('role="alert"');
    expect(html.indexOf('<h1')).toBeLessThan(firstAlert);
    expect(firstAlert).toBeLessThan(html.indexOf('Folga do dia'));
    expect(textOf(html)).toContain('Manhã');
  });

  it('só a primeira etapa do dia é a "Próxima", mesmo quando a etapa se divide entre dois períodos', async () => {
    await seedFreeHours(ownerId, [
      { weekday: MONDAY, period: 'manha', hours: 2 },
      { weekday: MONDAY, period: 'tarde', hours: 2 },
    ]);
    const activityId = await seedActivity(testDb.db, ownerId, { title: 'Cálculo II' });
    // 3h20 não cabem na capacidade de um período (menos de 2 h, com a folga de segurança): a mesma etapa ocupa a manhã
    // e a tarde. Comparar pelo `stepId` marcaria "Próxima" nos dois blocos.
    await seedStep(testDb.db, ownerId, activityId, { title: 'Lista 3', estimatedMinutes: 200 });

    const html = await renderToday();
    const text = textOf(html);

    expect(text.match(/Lista 3/g)).toHaveLength(2);
    expect(text.match(/Próxima/g)).toHaveLength(1);
    // O contrato de marcação de cada bloco: grupo rotulado pela etapa, origem do bloco e a região que anuncia o registro.
    expect(html.match(/aria-label="Lista 3"/g)).toHaveLength(2);
    expect(html.match(/data-source="interno"/g)).toHaveLength(2);
    expect(html.match(/role="status"/g)).toHaveLength(2);
  });

  it('sem rotina cadastrada, convida a abrir a Rotina e não desenha o plano do dia', async () => {
    const text = textOf(await renderToday());

    expect(text).toContain('Sua rotina está vazia');
    expect(text).toContain('Cadastre seus horários livres na Rotina.');
    expect(text).toContain('Abrir Rotina');
    expect(text).not.toContain('Folga do dia');
  });

  it('com rotina e nada planejado, mostra a folga inteira e convida a ver as atividades, sem períodos vazios', async () => {
    await seedFreeHours(ownerId, [{ weekday: MONDAY, period: 'manha', hours: 2 }]);

    const text = textOf(await renderToday());

    expect(text).toContain('Nada planejado para hoje');
    expect(text).toContain('Ver atividades');
    expect(text).toContain('Folga do dia 2h');
    expect(text).toContain('Planejado 0 min');
    expect(text).toContain('Livre 2h');
    expect(text).not.toContain('Manhã'); // a seção do período, sem nenhum bloco, não aparece
  });
});
