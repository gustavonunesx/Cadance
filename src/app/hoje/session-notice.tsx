'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';

// LAYOUT PROVISÓRIO — confirmar com o dono (P16).
const NOTICE_CLASS =
  'mb-4 rounded-[14px] border border-warning/35 bg-warning/15 px-3.5 py-3 text-sm break-words text-warning focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid';

type ShowNotice = (message: string | null) => void;

const SessionNoticeContext = createContext<ShowNotice>(() => {});

export function useSessionNotice(): ShowNotice {
  return useContext(SessionNoticeContext);
}

/**
 * O aviso fica acima dos blocos para sobreviver ao redesenho do Hoje: o bloco que registrou pode sumir ou mudar de
 * período, e o que ficou sem salvar não pode sumir junto.
 */
export function SessionNoticeArea({ children }: { children: ReactNode }): JSX.Element {
  const [notice, setNotice] = useState<string | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  // O foco também rola a tela até o aviso: quem tocou em Registrar pode estar lá embaixo.
  useEffect(() => {
    if (notice !== null) noticeRef.current?.focus();
  }, [notice]);

  return (
    <SessionNoticeContext value={setNotice}>
      {notice !== null && (
        <p ref={noticeRef} role="alert" tabIndex={-1} className={NOTICE_CLASS}>
          {notice}
        </p>
      )}
      {children}
    </SessionNoticeContext>
  );
}
