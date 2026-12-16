import type { JSX } from 'react';
import { formatDuration } from '@/lib/availability/format';
import { cn } from '@/lib/utils';

/** Duração em JetBrains Mono. Zero vira "0 min": o "—" de `formatDuration` não cabe no meio da frase. */
export function Duration({ minutes, className }: { minutes: number; className?: string }): JSX.Element {
  return (
    <span className={cn('font-mono whitespace-nowrap tabular-nums', className)}>
      {minutes === 0 ? '0 min' : formatDuration(minutes)}
    </span>
  );
}
