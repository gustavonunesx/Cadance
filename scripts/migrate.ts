// Aplica as migrations de `drizzle/` no banco do `.env.local`: npm run db:migrate
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from '@/lib/db/client';

// Etapa em andamento, para a mensagem de erro dizer o que falhou.
let step = 'verificar a conexão e o TLS';

/** O Drizzle embrulha o erro do driver: a `message` dele traz o SQL e os parâmetros; o motivo real fica em `cause`. */
function reasonOf(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  return error.cause instanceof Error ? error.cause.message : error.message;
}

async function main(): Promise<void> {
  // Conexão e TLS antes de qualquer DDL: se falharem aqui, nenhuma migration foi aplicada.
  const { rows } = await pool.query<{ ssl: boolean; version: string | null }>(
    'select ssl, version from pg_stat_ssl where pid = pg_backend_pid()',
  );
  const tls = rows[0];
  if (!tls?.ssl) throw new Error('A conexão com o banco não está usando TLS.');

  step = 'aplicar as migrations';
  await migrate(db, { migrationsFolder: 'drizzle' });
  console.log(`Migrations aplicadas. TLS ativo (${tls.version ?? 'versão desconhecida'}).`);
}

main()
  .catch((error: unknown) => {
    console.error(`Falha ao ${step}:`, reasonOf(error));
    process.exitCode = 1;
  })
  .finally(() => pool.end());
