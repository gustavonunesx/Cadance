import type { JSX } from 'react';
import { cn } from '@/lib/utils';

/** Trilha listrada da maquete: hachura diagonal cinza sobre o cartão, com um anel de 1 px. */
const HATCHED_TRACK_CLASS =
  'bg-[repeating-linear-gradient(135deg,rgba(156,163,175,0.30)_0_3px,transparent_3px_7px)] shadow-[inset_0_0_0_1px_var(--border)]';

interface ProgressBarProps {
  /** De 0 a 100; fora disso a barra trava no vazio ou no cheio. */
  percent: number;
  tone?: 'default' | 'warning';
  size?: 'sm' | 'md';
  hatched?: boolean;
}

/** Barra decorativa: os números ficam sempre impressos ao lado, por isso `aria-hidden`. */
export function ProgressBar({
  percent,
  tone = 'default',
  size = 'sm',
  hatched = false,
}: ProgressBarProps): JSX.Element {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      aria-hidden="true"
      className={cn(
        'overflow-hidden rounded-full',
        size === 'md' ? 'h-2.5' : 'h-1.5',
        hatched ? HATCHED_TRACK_CLASS : 'bg-background',
      )}
    >
      <div
        className={cn('h-full rounded-full', tone === 'warning' ? 'bg-warning' : 'bg-indigo-400')}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
