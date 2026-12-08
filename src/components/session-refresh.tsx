'use client';

import { useEffect } from 'react';

/**
 * Renova a sessão a partir do navegador: ao carregar o app e quando a aba volta a ficar visível (ela pode ficar aberta
 * por dias, sobretudo no celular). O servidor lê a sessão sem renovar (ver `requireUser`); só a resposta desta rota
 * consegue entregar o cookie novo. A biblioteca renova no máximo uma vez por dia; sem cookie de sessão, nada é gravado.
 */
export function SessionRefresh() {
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      // Falha ignorada de propósito (sem rede, servidor fora do ar): a tela não depende desta resposta, a sessão atual
      // segue valendo e a próxima volta à aba tenta de novo.
      fetch('/api/auth/get-session').catch(() => {});
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  return null;
}
