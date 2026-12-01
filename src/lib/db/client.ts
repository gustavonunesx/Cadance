import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '@/lib/env';
import * as schema from './schema';

/** Poucas conexões: o app é de uma pessoa só e funções serverless abrem conexões curtas. */
const MAX_CONNECTIONS = 2;

/** Quanto esperar por uma conexão. Sem limite (o padrão do `pg`), conexões presas esgotam o pool e o app trava. */
const CONNECTION_TIMEOUT_MS = 10_000;

// Reaproveita o pool entre recarregamentos do `next dev` (HMR); em produção o módulo carrega uma vez.
const globalForDb = globalThis as typeof globalThis & { cadencePool?: Pool };

function createPool(): Pool {
  // O Postgres da Railway usa certificado próprio. No `pg` 8.x, `sslmode=require` vira `ssl: true` (valida a
  // cadeia) e tende a falhar com ele; qualquer parâmetro `ssl*` da URL (`sslmode`, `ssl`, `sslrootcert`...)
  // ainda sobrescreveria o `ssl` do Pool. Por isso todos saem da URL e o TLS é imposto aqui: criptografa, mas
  // NÃO autentica o servidor (risco aceito, ver Riscos do plano; confirmar com `npm run db:migrate`, V9).
  const url = new URL(env.DATABASE_URL);
  for (const key of [...url.searchParams.keys()]) {
    if (key.toLowerCase().startsWith('ssl')) url.searchParams.delete(key);
  }
  const pool = new Pool({
    connectionString: url.toString(),
    max: MAX_CONNECTIONS,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    ssl: { rejectUnauthorized: false },
  });
  // Conexão ociosa que cai (reinício da Railway, reset do proxy TCP) faz o pool emitir 'error'; sem ouvinte isso
  // vira uncaughtException e derruba o processo. Registrado aqui, uma vez por pool (ele fica em cache no
  // `globalThis`). Só o nome do erro: a mensagem pode trazer host ou usuário.
  pool.on('error', (error) => console.error('Erro em conexão ociosa do banco:', error.name));
  return pool;
}

export const pool: Pool = globalForDb.cadencePool ?? createPool();
if (process.env.NODE_ENV !== 'production') globalForDb.cadencePool = pool;

export const db = drizzle({ client: pool, schema });
