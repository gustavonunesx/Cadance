import Link from 'next/link';
import type { JSX } from 'react';
import type { RiskAlert } from '@/lib/planning';
import { cn } from '@/lib/utils';
import { describeAlert } from './alert-copy';
import type { AlertTone } from './alert-copy';

// LAYOUT PROVISÓRIO — confirmar com o dono (P16).
const TONE_CLASS: Record<AlertTone, string> = {
  critico: 'border-destructive/45 bg-destructive/10 text-destructive',
  atencao: 'border-warning/35 bg-warning/15 text-warning',
  info: 'border-border bg-card text-muted-foreground',
};

const LINK_CLASS =
  'flex items-start gap-3 rounded-[14px] border px-3.5 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';

/** Todos, na ordem recebida, sem recolher e sem botão de fechar: alerta do plano não se dispensa. */
export function AlertsPanel({ alerts }: { alerts: readonly RiskAlert[] }): JSX.Element | null {
  if (alerts.length === 0) return null;

  return (
    <div className="mb-6 flex flex-col gap-2">
      {alerts.map((alert, index) => {
        const { tone, text, href } = describeAlert(alert);
        return (
          // Itens sem estado, redesenhados do servidor: a posição serve de chave.
          <div key={index} role="alert">
            <Link href={href} className={cn(LINK_CLASS, TONE_CLASS[tone])}>
              <span className="min-w-0 flex-1 break-words">{text}</span>
              <span aria-hidden="true">›</span>
            </Link>
          </div>
        );
      })}
    </div>
  );
}
