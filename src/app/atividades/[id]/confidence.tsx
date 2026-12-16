import type { JSX } from 'react';
import { CONFIDENCE_LABELS } from '@/lib/activities/labels';
import type { Confidence } from '@/lib/activities/types';
import { cn } from '@/lib/utils';

/** Quantas das três barras ficam preenchidas. */
const FILLED_BARS: Record<Confidence, number> = { alta: 3, media: 2, baixa: 1 };
/** 4, 8 e 12 px: as barras crescem da esquerda para a direita. */
const BAR_HEIGHT_CLASSES = ['h-1', 'h-2', 'h-3'] as const;

/** Confiança da IA na estimativa: três barras e o texto. O texto diz o nível; as barras e o âmbar da "baixa" só reforçam. */
export function ConfidenceIndicator({ level, className }: { level: Confidence; className?: string }): JSX.Element {
  const isLow = level === 'baixa';
  const filledClass = isLow ? 'bg-warning' : 'bg-indigo-400';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-[13px]',
        isLow ? 'text-warning' : 'text-muted-foreground',
        className,
      )}
    >
      <span aria-hidden="true" className="inline-flex h-3 items-end gap-0.5">
        {BAR_HEIGHT_CLASSES.map((heightClass, index) => (
          <span
            key={heightClass}
            className={cn('w-[3px] rounded-[1px]', heightClass, index < FILLED_BARS[level] ? filledClass : 'bg-border')}
          />
        ))}
      </span>
      {CONFIDENCE_LABELS[level]}
    </span>
  );
}
