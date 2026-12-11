import { AppNav } from '@/components/app-nav';
import { getAvailability } from '@/lib/availability';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { RoutineForm } from './routine-form';

export default async function RotinaPage() {
  const { userId } = await requireUser();
  const slots = await getAvailability(db, userId);
  return (
    <>
      <AppNav current="rotina" />
      <RoutineForm initialSlots={slots} />
    </>
  );
}
