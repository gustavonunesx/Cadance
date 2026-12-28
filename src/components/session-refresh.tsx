'use client';

import { useEffect } from 'react';

/**
 * A rota da biblioteca que lê a sessão e, uma vez por dia, devolve o cookie renovado. Os testes usam esta mesma
 * constante: um caminho errado aqui falha a suíte.
 */
export const SESSION_REFRESH_PATH = '/api/auth/get-session';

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
      // A resposta é lida até o fim só para o pedido terminar: sem ler o corpo, o navegador o deixa aberto.
      fetch(SESSION_REFRESH_PATH)
        .then((response) => response.arrayBuffer())
        .catch(() => {});
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  return null;
}
