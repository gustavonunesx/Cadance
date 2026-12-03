'use server';

import { revalidatePath } from 'next/cache';
import { availabilitySchema, saveAvailability } from '@/lib/availability';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { SAVE_ERROR_MESSAGE } from './messages';

export type SaveRoutineResult = { ok: true } | { ok: false; message: string };

/**
 * Só o nome do erro e o código do driver ou da rede, quando houver. A mensagem do Drizzle traz o SQL e os
 * parâmetros, e o `cause` do `pg` pode trazer host, porta ou usuário do banco.
 */
function describeDbError(error: unknown): string {
  if (!(error instanceof Error)) return 'erro desconhecido';
  const { cause } = error;
  const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : undefined;
  return typeof code === 'string' ? `${error.name} (${code})` : error.name;
}

/** `slots` chega do navegador: é `unknown` de propósito e só vira `AvailabilitySlot[]` depois do schema. */
export async function saveRoutine(slots: unknown): Promise<SaveRoutineResult> {
  const { userId } = await requireUser();

  const parsed = availabilitySchema.safeParse(slots);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  try {
    await saveAvailability(db, userId, parsed.data);
  } catch (error) {
    console.error('[rotina] falha ao gravar a disponibilidade:', describeDbError(error));
    return { ok: false, message: SAVE_ERROR_MESSAGE };
  }

  revalidatePath('/rotina');
  return { ok: true };
}
