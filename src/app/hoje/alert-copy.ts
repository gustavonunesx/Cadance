import { formatDuration } from '@/lib/availability/format';
import { formatDayMonth } from '@/lib/dates';
import type { RiskAlert } from '@/lib/planning';

export type AlertTone = 'critico' | 'atencao' | 'info';

export interface AlertCopy {
  tone: AlertTone;
  text: string;
  href: string;
}

const ACTIVITIES_PATH = '/atividades';

// COPY PROVISÓRIA — confirmar com o dono (P16).
/** O texto, o tom e o destino de cada alerta. Sem `default`: um `kind` novo não compila até ganhar o dele. */
export function describeAlert(alert: RiskAlert): AlertCopy {
  switch (alert.kind) {
    case 'inviavel': {
      const stretch =
        alert.stretchDeadlineTo === null ? '' : `estender o prazo até ${formatDayMonth(alert.stretchDeadlineTo)}, `;
      return {
        tone: 'critico',
        text: `“${alert.activityTitle}” não fecha no prazo: faltam ${formatDuration(alert.deficitMinutes)}. Saídas: ${stretch}somar ${formatDuration(alert.addMinutesPerDay)} por dia ou cortar ${formatDuration(alert.cutScopeMinutes)} do escopo.`,
        href: `${ACTIVITIES_PATH}/${alert.activityId}`,
      };
    }
    case 'passou_do_estimado':
      return {
        tone: 'atencao',
        text: `A etapa “${alert.stepTitle}” (${alert.activityTitle}) já levou ${formatDuration(alert.actualMinutes)} de ${formatDuration(alert.estimatedMinutes)} estimados. Reestime-a ou conclua-a.`,
        href: `${ACTIVITIES_PATH}/${alert.activityId}`,
      };
    case 'divergencia':
      return {
        tone: 'atencao',
        text: `Hoje, “${alert.stepTitle}” levou ${formatDuration(alert.actualMinutes)}, e pela estimativa faltava ${formatDuration(alert.plannedMinutes)}. Vale rever as próximas etapas de “${alert.activityTitle}”.`,
        href: `${ACTIVITIES_PATH}/${alert.activityId}`,
      };
    case 'aguardando_aprovacao':
      return {
        tone: 'info',
        text:
          alert.pendingSteps === 1
            ? '1 etapa aguarda sua aprovação e ainda não entra no cronograma.'
            : `${alert.pendingSteps} etapas aguardam sua aprovação e ainda não entram no cronograma.`,
        href: ACTIVITIES_PATH,
      };
    case 'sem_estimativa':
      return {
        tone: 'info',
        text:
          alert.stepIds.length === 1
            ? '1 etapa sem estimativa não entrou neste plano.'
            : `${alert.stepIds.length} etapas sem estimativa não entraram neste plano.`,
        href: ACTIVITIES_PATH,
      };
  }
}
