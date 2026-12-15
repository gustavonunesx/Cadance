import { expect, it, vi } from 'vitest';

// Roda o script de verdade com a conexão trocada: o erro é o que o `pg` entrega para uma porta fechada em `localhost`.
vi.mock('@/lib/db/client', () => ({
  db: {},
  pool: {
    query: async () => {
      throw Object.assign(new AggregateError([], ''), { code: 'ECONNREFUSED' });
    },
    end: async () => {},
  },
}));

it('db:migrate com o banco inacessível mostra o código, não um motivo em branco', async () => {
  const exitCode = process.exitCode;
  const printed = vi.spyOn(console, 'error').mockImplementation(() => {});

  await import('../../scripts/migrate');
  await vi.waitFor(() => expect(printed).toHaveBeenCalled());
  process.exitCode = exitCode; // o script marca a falha no processo, que aqui é o do Vitest

  expect(printed.mock.calls).toEqual([['Falha ao verificar a conexão e o TLS:', 'ECONNREFUSED']]);
});
