import { eq, sql } from 'drizzle-orm';
import { availability } from '@/lib/db/schema';
import type { Database } from '@/lib/db/types';
import type { AvailabilitySlot } from '@/lib/scheduler';
import { rowsToSlots, slotsToRows } from './mapping';

/** Os 21 slots do usuário (linha ausente vira 0 h), no formato que `generateSchedule` aceita. */
export async function getAvailability(db: Database, userId: string): Promise<AvailabilitySlot[]> {
  const rows = await db
    .select({
      weekday: availability.weekday,
      period: availability.period,
      hours: availability.hours,
      isPeak: availability.isPeak,
    })
    .from(availability)
    .where(eq(availability.userId, userId));
  return rowsToSlots(rows);
}

/** Um upsert das 21 linhas; o conflito é por (user_id, weekday, period), então nunca toca linhas de outro usuário. */
export async function saveAvailability(
  db: Database,
  userId: string,
  slots: readonly AvailabilitySlot[],
): Promise<void> {
  const values = slotsToRows(slots).map((row) => ({ ...row, userId }));
  await db
    .insert(availability)
    .values(values)
    .onConflictDoUpdate({
      target: [availability.userId, availability.weekday, availability.period],
      set: {
        hours: sql.raw(`excluded.${availability.hours.name}`),
        isPeak: sql.raw(`excluded.${availability.isPeak.name}`),
      },
    });
}
