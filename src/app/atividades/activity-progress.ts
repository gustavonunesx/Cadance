import type { StepRecord } from '@/lib/activities/types';

export interface ActivityProgress {
  /** Etapas que entram na conta: o "Y" de "X de Y etapas". */
  approvedSteps: number;
  /** Dessas, as concluídas: o "X". */
  doneSteps: number;
  actualMinutes: number;
  estimatedMinutes: number;
  /** Tempo registrado sobre o estimado, de 0 a 100: passando da estimativa a barra só fica cheia. */
  percent: number;
}

type CountedStep = StepRecord & { approvedAt: Date; estimatedMinutes: number };

/** O banco garante que etapa aprovada tem estimativa (`etapa_aprovada_tem_estimativa`); o tipo só carrega isso. */
function isCounted(step: StepRecord): step is CountedStep {
  return step.approvedAt !== null && step.estimatedMinutes !== null;
}

/** Só conta etapa aprovada (`approvedAt !== null`) e com estimativa; sem nenhuma, devolve `null`. */
export function summarizeProgress(steps: readonly StepRecord[]): ActivityProgress | null {
  const counted = steps.filter(isCounted);
  if (counted.length === 0) return null;

  const actualMinutes = counted.reduce((total, step) => total + step.actualMinutes, 0);
  const estimatedMinutes = counted.reduce((total, step) => total + step.estimatedMinutes, 0);
  const percent = estimatedMinutes === 0 ? 0 : Math.min(100, Math.round((actualMinutes / estimatedMinutes) * 100));

  return {
    approvedSteps: counted.length,
    doneSteps: counted.filter((step) => step.status === 'concluida').length,
    actualMinutes,
    estimatedMinutes,
    percent,
  };
}
