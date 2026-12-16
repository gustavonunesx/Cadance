export type BlockCardMode = 'rest' | 'next' | 'running' | 'paused' | 'recording';

export interface BlockCardState {
  /** A próxima etapa do dia (`findNextBlock`). */
  isNext: boolean;
  /** O registro da sessão está aberto. */
  isRecording: boolean;
  isRunning: boolean;
  /** O cronômetro já foi iniciado: correndo, ou pausado com o tempo guardado. */
  isStarted: boolean;
}

/**
 * Como o cartão do bloco se desenha. O destaque da próxima etapa só vale em repouso: com o registro aberto ou o
 * cronômetro iniciado, o cartão é o do que está acontecendo (a PRD pede que nada mais dispute a atenção).
 */
export function blockCardMode({ isNext, isRecording, isRunning, isStarted }: BlockCardState): BlockCardMode {
  if (isRecording) return 'recording';
  if (isRunning) return 'running';
  if (isStarted) return 'paused';
  return isNext ? 'next' : 'rest';
}
