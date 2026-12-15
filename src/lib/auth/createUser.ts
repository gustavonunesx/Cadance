import { user } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';
import { emailSchema } from './emailSchema';

export interface NewUser {
  email: string;
  name?: string;
}

/**
 * Cria o único usuário do app (o cadastro público está desligado). Sem senha: o login é só por link.
 * `emailVerified: true` evita o caminho "conta não confirmada" do plugin de link mágico.
 */
export async function createUser(db: Database, input: NewUser): Promise<{ id: string }> {
  const parsed = emailSchema.safeParse(input.email);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const email = parsed.data;
  const name = input.name?.trim() || email.split('@')[0];
  const [created] = await db.insert(user).values({ name, email, emailVerified: true }).returning({ id: user.id });
  return created;
}
