import type { JSX } from 'react';
import { Input } from '@/components/ui/input';
import { PRIORITIES } from '@/lib/activities/constants';
import { PRIORITY_LABELS } from '@/lib/activities/labels';
import type { Draft } from './plan-draft';
import { INPUT_CLASS, LABEL_CLASS, SELECT_CLASS } from './review-shared';

const GROUP_CLASS = 'flex flex-col gap-1.5';

interface PlanFieldsProps {
  priority: Draft['priority'];
  /** '' = sem prazo. */
  deadline: string;
  onPriorityChange: (priority: Draft['priority']) => void;
  onDeadlineChange: (deadline: string) => void;
}

/** Prioridade e prazo do plano, lado a lado. */
export function PlanFields({ priority, deadline, onPriorityChange, onDeadlineChange }: PlanFieldsProps): JSX.Element {
  return (
    // No computador a seção "Plano" não tem título, e os campos descem 20 px do que vem antes.
    <div className="grid grid-cols-2 gap-3 lg:mt-5">
      <div className={GROUP_CLASS}>
        <label htmlFor="plan-priority" className={LABEL_CLASS}>
          Prioridade
        </label>
        <select
          id="plan-priority"
          value={priority}
          onChange={(event) => {
            const next = PRIORITIES.find((item) => item === event.target.value);
            if (next) onPriorityChange(next);
          }}
          className={SELECT_CLASS}
        >
          {PRIORITIES.map((item) => (
            <option key={item} value={item}>
              {PRIORITY_LABELS[item]}
            </option>
          ))}
        </select>
      </div>

      <div className={GROUP_CLASS}>
        <label htmlFor="plan-deadline" className={LABEL_CLASS}>
          Prazo (opcional)
        </label>
        <Input
          id="plan-deadline"
          type="date"
          value={deadline}
          onChange={(event) => onDeadlineChange(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}
