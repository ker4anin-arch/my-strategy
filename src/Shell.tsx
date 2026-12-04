import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';

export type StepKey = 'understand' | 'context' | 'reflect' | 'plan' | 'team';

export const steps: { key: StepKey; label: string; hint: string }[] = [
  { key: 'understand', label: 'Пойми', hint: 'Смыслы' },
  { key: 'context', label: 'Примерь', hint: 'Роль' },
  { key: 'reflect', label: 'Переосмысли', hint: 'Вклад' },
  { key: 'plan', label: 'Действуй', hint: 'План' },
  { key: 'team', label: 'Объединяй', hint: 'Команда' },
];

/** Roadmap-рейл пути: точки на одной линии, заливка до текущего шага
 *  анимируется один раз при монтировании. Под 760 px — вертикальный список. */
export function Stepper({ current, complete, navigate }: {
  current: string;
  complete: number[];
  navigate: (route: string) => void;
}) {
  const found = steps.findIndex(step => step.key === current);
  const activeIndex = found;
  const fill = activeIndex < 0 ? '100%' : `${(activeIndex / (steps.length - 1)) * 100}%`;
  return <nav className="stepper" aria-label="Шаги пути">
    <div className="stepper-rail" aria-hidden="true"><i style={{ '--fill': fill } as CSSProperties} /></div>
    <ol>
      {steps.map((step, index) => {
        const active = index === activeIndex;
        const pathDone = activeIndex < 0;
        const done = pathDone || (!active && (complete.includes(index + 1) || index < activeIndex));
        const state = active ? 'current' : done ? 'done' : 'planned';
        return <li key={step.key} className={'is-' + state}>
          <button type="button" onClick={() => navigate(step.key)} aria-current={active ? 'step' : undefined}>
            <span className="stepper-dot">{done ? <Check size={12} strokeWidth={3} /> : index + 1}</span>
            <span className="stepper-title">{step.label}</span>
            <span className="stepper-sub">{active ? 'сейчас' : done ? 'готово' : step.hint}</span>
          </button>
        </li>;
      })}
    </ol>
  </nav>;
}
