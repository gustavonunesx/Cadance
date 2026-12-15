import { unstable_rethrow } from 'next/navigation';
import type { SaveRoutineResult } from './actions';
import { SAVE_ERROR_MESSAGE } from './messages';

/**
 * Chama a Server Action de salvar e entrega um resultado para a tela. A chamada rejeita quando a rede cai (sem isto a
 * tela viraria a página de erro e perderia os ajustes) e quando a action redireciona (sessão expirada): o redirect é
 * do Next e segue adiante. Se o Next não consegue montar a página de destino do redirect, a chamada resolve sem nada.
 */
export async function settleSave(save: () => Promise<SaveRoutineResult | undefined>): Promise<SaveRoutineResult> {
  const failure: SaveRoutineResult = { ok: false, message: SAVE_ERROR_MESSAGE };
  try {
    return (await save()) ?? failure;
  } catch (error) {
    unstable_rethrow(error);
    return failure;
  }
}
