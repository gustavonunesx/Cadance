import Link from 'next/link';
import type { JSX } from 'react';
import { cn } from '@/lib/utils';

type NavSection = 'hoje' | 'atividades' | 'rotina';

// LAYOUT PROVISÓRIO e COPY PROVISÓRIA — confirmar com o dono (P16).
const LINKS: readonly { section: NavSection; href: string; label: string }[] = [
  { section: 'hoje', href: '/hoje', label: 'Hoje' },
  { section: 'atividades', href: '/atividades', label: 'Atividades' },
  { section: 'rotina', href: '/rotina', label: 'Rotina' },
];

/** Menu principal. Centralizado e sem largura própria: serve tanto a telas estreitas quanto à grade larga da Rotina. */
export function AppNav({ current }: { current: NavSection }): JSX.Element {
  return (
    <nav aria-label="Principal" className="px-4 pt-3">
      <ul className="flex justify-center gap-1">
        {LINKS.map(({ section, href, label }) => (
          <li key={section}>
            <Link
              href={href}
              aria-current={section === current ? 'page' : undefined}
              className={cn(
                'flex h-11 items-center rounded-xl border border-transparent px-4 text-sm text-muted-foreground hover:text-foreground',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
                section === current && 'border-border bg-card text-foreground',
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
