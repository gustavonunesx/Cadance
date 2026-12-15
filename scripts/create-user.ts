// Cria o único usuário do Cadence (o cadastro público está desligado).
// Uso: npm run create-user -- seu@email.com "Seu nome"
import { createUser } from '@/lib/auth/createUser';
import { db, pool } from '@/lib/db/client';

/** O Drizzle embrulha o erro do driver: a `message` dele traz o SQL e os parâmetros (e-mail, nome); o motivo real fica em `cause`. */
function reasonOf(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause;
  if (!(cause instanceof Error)) return error.message;
  // Com o banco inacessível o `cause` é um AggregateError de mensagem vazia: quem informa é o código (ECONNREFUSED).
  if (cause.message) return cause.message;
  return 'code' in cause && typeof cause.code === 'string' ? cause.code : cause.name;
}

async function main(): Promise<void> {
  const [email, name] = process.argv.slice(2);
  if (!email) throw new Error('Informe o e-mail: npm run create-user -- seu@email.com "Seu nome"');

  const created = await createUser(db, { email, name });
  console.log(`Usuário criado (id ${created.id}). Agora é só pedir o link em /login.`);
}

main()
  .catch((error: unknown) => {
    console.error('Não foi possível criar o usuário:', reasonOf(error));
    process.exitCode = 1;
  })
  .finally(() => pool.end());
