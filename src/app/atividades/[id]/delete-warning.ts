import type { StepRecord } from '@/lib/activities/types';
import { formatDuration } from '@/lib/availability/format';

// COPY PROVISÓRIA — confirmar com o dono (P16).
/**
 * O que "Excluir atividade" leva junto, dito antes de a pessoa confirmar: todas as etapas (aprovadas ou não) e o tempo
 * registrado nelas. Sem tempo registrado, o aviso não fala em tempo. Puro, sem React.
 */
export function describeDeletion(steps: readonly StepRecord[]): string {
  const loggedMinutes = steps.reduce((total, step) => total + step.actualMinutes, 0);
  const lost = ['a atividade', steps.length === 1 ? '1 etapa' : `as ${steps.length} etapas`];
  const list =
    loggedMinutes > 0
      ? `${lost.join(', ')} e ${formatDuration(loggedMinutes)} de tempo registrado`
      : lost.join(' e ');
  return `Isso apaga ${list}. Não dá para desfazer.`;
}
