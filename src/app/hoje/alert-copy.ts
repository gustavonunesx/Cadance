import { formatDuration } from '@/lib/availability/format';
import { formatDayMonth } from '@/lib/dates';
import type { RiskAlert } from '@/lib/planning';

export type AlertTone = 'critico' | 'atencao' | 'info';

/** Um pedaço de frase: texto corrido, ou uma duração (que a tela escreve em mono). */
export type CopyPart = string | { minutes: number };

export interface AlertCopy {
  tone: AlertTone;
  /** O rótulo acima do título; só a inviabilidade tem. */
  kicker: string | null;
  title: string;
  body: readonly CopyPart[];
  /** As saídas listadas abaixo do corpo; só a inviabilidade tem. */
  exits: readonly (readonly CopyPart[])[];
  /** O convite no fim do alerta crítico; os compactos não têm. */
  cta: string | null;
  href: string;
}

type InfeasibleAlert = Extract<RiskAlert, { kind: 'inviavel' }>;

const ACTIVITIES_PATH = '/atividades';

function dur(minutes: number): CopyPart {
  return { minutes };
}

/** O texto corrido dos pedaços, com as durações como "1h30" e "40 min" (zero é "0 min", como no `Duration`): usado nos testes. */
export function copyText(parts: readonly CopyPart[]): string {
  return parts
    .map((part) => {
      if (typeof part === 'string') return part;
      return part.minutes === 0 ? '0 min' : formatDuration(part.minutes);
    })
    .join('');
}

/** "Estender o prazo" só entra quando há uma data para esticar (`stretchDeadlineTo`). */
function infeasibleExits(alert: InfeasibleAlert): CopyPart[][] {
  const stretch: CopyPart[][] =
    alert.stretchDeadlineTo === null ? [] : [[`Estender o prazo até ${formatDayMonth(alert.stretchDeadlineTo)}`]];
  return [
    ...stretch,
    ['Somar ', dur(alert.addMinutesPerDay), ' por dia'],
    ['Cortar ', dur(alert.cutScopeMinutes), ' do escopo'],
  ];
}

/** O texto, o tom e o destino de cada alerta. Sem `default`: um `kind` novo não compila até ganhar o dele. */
export function describeAlert(alert: RiskAlert): AlertCopy {
  switch (alert.kind) {
    case 'inviavel':
      return {
        tone: 'critico',
        kicker: 'Prazo em risco',
        title: `${alert.activityTitle} não fecha no prazo`,
        body: ['Faltam ', dur(alert.deficitMinutes), ' para concluir a tempo. Saídas:'],
        exits: infeasibleExits(alert),
        cta: 'Abrir atividade',
        href: `${ACTIVITIES_PATH}/${alert.activityId}`,
      };
    case 'passou_do_estimado':
      return {
        tone: 'atencao',
        kicker: null,
        title: 'Etapa passou do estimado',
        body: [
          `“${alert.stepTitle}” (${alert.activityTitle}) já levou `,
          dur(alert.actualMinutes),
          ' de ',
          dur(alert.estimatedMinutes),
          ' estimados. Reestime ou conclua a etapa.',
        ],
        exits: [],
        cta: null,
        href: `${ACTIVITIES_PATH}/${alert.activityId}`,
      };
    case 'divergencia':
      return {
        tone: 'atencao',
        kicker: null,
        title: 'Sessão acima do planejado',
        body: [
          `Hoje, “${alert.stepTitle}” levou `,
          dur(alert.actualMinutes),
          ', e pela estimativa faltava ',
          dur(alert.plannedMinutes),
          `. Vale rever as próximas etapas de ${alert.activityTitle}.`,
        ],
        exits: [],
        cta: null,
        href: `${ACTIVITIES_PATH}/${alert.activityId}`,
      };
    case 'aguardando_aprovacao':
      return {
        tone: 'info',
        kicker: null,
        title: 'Aguardando aprovação',
        body: [
          alert.pendingSteps === 1
            ? '1 etapa aguarda sua aprovação e ainda não entra no cronograma.'
            : `${alert.pendingSteps} etapas aguardam sua aprovação e ainda não entram no cronograma.`,
        ],
        exits: [],
        cta: null,
        href: ACTIVITIES_PATH,
      };
    case 'sem_estimativa':
      return {
        tone: 'info',
        kicker: null,
        title: 'Sem estimativa',
        body: [
          alert.stepIds.length === 1
            ? '1 etapa sem estimativa não entrou neste plano.'
            : `${alert.stepIds.length} etapas sem estimativa não entraram neste plano.`,
        ],
        exits: [],
        cta: null,
        href: ACTIVITIES_PATH,
      };
  }
}
