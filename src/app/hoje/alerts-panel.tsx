import Link from 'next/link';
import type { JSX } from 'react';
import { Duration } from '@/components/duration';
import { AlertCircleIcon, AlertTriangleIcon, ChevronRightIcon, InfoIcon } from '@/components/icons';
import type { IconProps } from '@/components/icons';
import type { RiskAlert } from '@/lib/planning';
import { cn } from '@/lib/utils';
import { describeAlert } from './alert-copy';
import type { AlertCopy, AlertTone, CopyPart } from './alert-copy';
import { FOCUS_CLASS } from './control-styles';

interface ToneStyle {
  box: string;
  accent: string;
  Icon: (props: IconProps) => JSX.Element;
}

const TONE_STYLE: Record<AlertTone, ToneStyle> = {
  critico: { box: 'border-destructive/45 bg-destructive/12', accent: 'text-red-300', Icon: AlertTriangleIcon },
  atencao: { box: 'border-warning/35 bg-warning/15', accent: 'text-warning', Icon: AlertCircleIcon },
  info: { box: 'border-border bg-card', accent: 'text-indigo-400', Icon: InfoIcon },
};

/** O texto do alerta, com cada duração em JetBrains Mono (`Duration`). */
function Parts({ parts }: { parts: readonly CopyPart[] }): JSX.Element {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === 'string' ? part : <Duration key={index} minutes={part.minutes} />,
      )}
    </>
  );
}

/** A inviabilidade: o que falta, as saídas e o convite para abrir a atividade. */
function CriticalAlert({ copy }: { copy: AlertCopy }): JSX.Element {
  const { box, accent, Icon } = TONE_STYLE[copy.tone];

  return (
    <Link href={copy.href} className={cn('flex items-start gap-3 rounded-[14px] border p-3.5', box, FOCUS_CLASS)}>
      <Icon size={22} className={cn('mt-0.5', accent)} />
      <div className="min-w-0 flex-1">
        {copy.kicker !== null && <p className={cn('text-[13px] font-bold', accent)}>{copy.kicker}</p>}
        <h2 className="mt-0.5 text-[17px] leading-[1.3] font-bold break-words">{copy.title}</h2>
        <p className="mt-1.5 text-[15px] break-words">
          <Parts parts={copy.body} />
        </p>
        {copy.exits.length > 0 && (
          <ul className="mt-2.5 flex flex-col gap-1.5 lg:flex-row lg:flex-wrap lg:gap-x-7">
            {copy.exits.map((exit, index) => (
              // Itens sem estado, redesenhados do servidor: a posição serve de chave.
              <li key={index} className="flex items-baseline gap-2.5 text-[15px]">
                <span aria-hidden="true" className="size-[5px] shrink-0 -translate-y-[3px] rounded-full bg-red-300" />
                <span className="break-words">
                  <Parts parts={exit} />
                </span>
              </li>
            ))}
          </ul>
        )}
        {copy.cta !== null && (
          <p className={cn('mt-3 flex items-center gap-0.5 text-sm font-bold', accent)}>
            {copy.cta}
            <ChevronRightIcon size={16} />
          </p>
        )}
      </div>
    </Link>
  );
}

/** Atenção e informação: título, uma frase e a seta. */
function CompactAlert({ copy }: { copy: AlertCopy }): JSX.Element {
  const { box, accent, Icon } = TONE_STYLE[copy.tone];

  return (
    <Link href={copy.href} className={cn('flex items-start gap-3 rounded-[14px] border px-3.5 py-3', box, FOCUS_CLASS)}>
      <Icon size={20} className={cn('mt-px', accent)} />
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-bold', accent)}>{copy.title}</p>
        <p className="mt-0.5 text-sm break-words text-foreground">
          <Parts parts={copy.body} />
        </p>
      </div>
      <ChevronRightIcon size={18} className="mt-0.5 text-muted-foreground" />
    </Link>
  );
}

/**
 * Todos, na ordem recebida, sem recolher e sem botão de fechar: alerta do plano não se dispensa. No computador o crítico
 * ocupa a largura toda e os demais ficam em duas colunas.
 */
export function AlertsPanel({ alerts }: { alerts: readonly RiskAlert[] }): JSX.Element | null {
  if (alerts.length === 0) return null;

  return (
    <div className="mb-5 flex flex-col gap-2 lg:mb-6 lg:grid lg:grid-cols-2 lg:gap-3">
      {alerts.map((alert, index) => {
        const copy = describeAlert(alert);
        const isCritical = copy.tone === 'critico';
        return (
          // Itens sem estado, redesenhados do servidor: a posição serve de chave.
          <div key={index} role="alert" className={isCritical ? 'lg:col-span-2' : undefined}>
            {isCritical ? <CriticalAlert copy={copy} /> : <CompactAlert copy={copy} />}
          </div>
        );
      })}
    </div>
  );
}
