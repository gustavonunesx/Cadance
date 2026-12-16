import Link from 'next/link';
import type { JSX } from 'react';
import { ClockIcon, ListChecksIcon, SunIcon } from '@/components/icons';
import type { IconProps } from '@/components/icons';
import { cn } from '@/lib/utils';

export type NavSection = 'hoje' | 'atividades' | 'rotina';

const LINKS: readonly {
  section: NavSection;
  href: string;
  label: string;
  Icon: (props: IconProps) => JSX.Element;
}[] = [
  { section: 'hoje', href: '/hoje', label: 'Hoje', Icon: SunIcon },
  { section: 'atividades', href: '/atividades', label: 'Atividades', Icon: ListChecksIcon },
  { section: 'rotina', href: '/rotina', label: 'Rotina', Icon: ClockIcon },
];

interface AppNavProps {
  current: NavSection;
  /**
   * `bar`: barra de abas fixa no rodapé do celular. `hidden`: sem a barra no celular (telas de detalhe e de formulário,
   * que trazem o próprio "Voltar"). No computador o menu fica sempre no topo.
   */
  mobile?: 'bar' | 'hidden';
}

/**
 * Menu principal: uma só `<nav>` que muda de forma no `md` (768 px). No celular é a barra de abas do rodapé; no
 * computador, a barra do topo da página, com a marca.
 */
export function AppNav({ current, mobile = 'bar' }: AppNavProps): JSX.Element {
  return (
    <header className="md:border-b md:border-border">
      <div className="md:mx-auto md:flex md:min-h-16 md:max-w-[1280px] md:items-center md:gap-7 md:px-6">
        <span className="hidden text-lg font-bold md:block">Cadence</span>
        <nav
          aria-label="Principal"
          className={cn(
            'fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]',
            'md:static md:z-auto md:border-t-0 md:bg-transparent md:pb-0',
            mobile === 'hidden' && 'max-md:hidden',
          )}
        >
          <ul className="flex md:gap-1">
            {LINKS.map(({ section, href, label, Icon }) => {
              const isCurrent = section === current;
              return (
                <li key={section} className="flex-1 md:flex-none">
                  <Link
                    href={href}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={cn(
                      'flex min-h-[68px] flex-col items-center justify-center gap-1 text-xs',
                      'md:min-h-11 md:flex-row md:gap-2 md:rounded-[12px] md:border md:px-4 md:text-[15px]',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
                      isCurrent
                        ? 'font-bold text-foreground md:border-border md:bg-card'
                        : 'font-medium text-muted-foreground md:border-transparent md:hover:text-foreground',
                    )}
                  >
                    {/* Celular: o ícone fica numa pílula de 56x30 (a atual é preenchida). Computador: ícone solto. */}
                    <span
                      className={cn(
                        'flex h-[30px] w-14 items-center justify-center rounded-full md:h-auto md:w-auto',
                        isCurrent && 'bg-primary/30 text-indigo-300 md:bg-transparent md:text-inherit',
                      )}
                    >
                      <Icon size={22} className="md:size-[18px]" />
                    </span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
