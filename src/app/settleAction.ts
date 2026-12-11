import { unstable_rethrow } from 'next/navigation';

export type ActionResult = { ok: true } | { ok: false; message: string };

// COPY PROVISÓRIA — confirmar com o dono (P16).
export const ACTION_ERROR_MESSAGE = 'Não foi possível concluir agora. Confira sua conexão e tente de novo.';

/**
 * Chama uma Server Action e entrega um resultado para a tela (o `settleSave` da Rotina, genérico). A chamada rejeita
 * quando a rede cai (sem isto a tela viraria a página de erro e perderia o que foi digitado) e quando a action
 * redireciona (sucesso que muda de tela ou sessão expirada): o redirect é do Next e segue adiante. Se o Next não
 * consegue montar a página de destino do redirect, a chamada resolve sem nada.
 */
export async function settleAction<T>(call: () => Promise<T | undefined>, failure: T): Promise<T> {
  try {
    return (await call()) ?? failure;
  } catch (error) {
    unstable_rethrow(error);
    return failure;
  }
}
