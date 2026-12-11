import { activities, activitySteps } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';

/** Insere uma atividade `estudo`, ativa e sem prazo, e devolve o id. */
export async function seedActivity(
  db: Database,
  userId: string,
  values: Partial<typeof activities.$inferInsert> = {},
): Promise<string> {
  const [created] = await db
    .insert(activities)
    .values({ title: 'Atividade de teste', category: 'estudo', ...values, userId })
    .returning({ id: activities.id });
  return created.id;
}

/**
 * Insere uma etapa aprovada agora, de 60 min, na posição 0, e devolve o id. Para uma etapa sem estimativa, passe
 * também `approvedAt: null` (o banco não aceita aprovada sem estimativa).
 */
export async function seedStep(
  db: Database,
  userId: string,
  activityId: string,
  values: Partial<typeof activitySteps.$inferInsert> = {},
): Promise<string> {
  const [created] = await db
    .insert(activitySteps)
    .values({
      title: 'Etapa de teste',
      orderIndex: 0,
      estimatedMinutes: 60,
      approvedAt: new Date(),
      ...values,
      activityId,
      userId,
    })
    .returning({ id: activitySteps.id });
  return created.id;
}
