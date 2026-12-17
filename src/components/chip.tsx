import type { JSX, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ChipTone = 'neutral' | 'warn' | 'ok' | 'primary';

const TONE_CLASSES: Record<ChipTone, string> = {
  neutral: 'border-border text-muted-foreground',
  warn: 'border-warning/35 bg-warning/15 text-warning',
  ok: 'border-success/35 bg-success/15 text-success',
  primary: 'border-indigo-400/45 bg-primary/15 text-indigo-300',
};

interface ChipProps {
  tone?: ChipTone;
  /** Ícone decorativo, antes do texto. */
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Etiqueta em pílula (status, aviso, folga). O sentido vem sempre do texto; a cor só reforça. */
export function Chip({ tone = 'neutral', icon, children, className }: ChipProps): JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex min-h-[26px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] leading-tight whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
