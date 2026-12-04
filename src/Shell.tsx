import { Check } from 'lucide-react';

export type StepKey = 'understand' | 'context' | 'reflect' | 'plan' | 'team';

export const steps: { key: StepKey; label: string; hint: string }[] = [
  { key: 'understand', label: 'Пойми', hint: 'Смыслы' },
  { key: 'context', label: 'Примерь', hint: 'Роль' },
  { key: 'reflect', label: 'Переосмысли', hint: 'Вклад' },
  { key: 'plan', label: 'Действуй', hint: 'План' },
  { key: 'team', label: 'Объединяй', hint: 'Команда' },
];

/** Горизонтальный прогресс пути: узлы соединены лучом, по которому бежит свет. */
export function Stepper({ current, complete, navigate }: {
  current: string;
  complete: number[];
  navigate: (route: string) => void;
}) {
  const activeIndex = steps.findIndex(step => step.key === current);
  return <nav className="stepper" aria-label="Шаги пути">
    <ol>
      {steps.map((step, index) => {
        const index_home = index + 1;
        const done = complete.includes(index_home);
        const active = step.key === current;
        return <li key={step.key} className={active ? 'is-active' : done ? 'is-done' : activeIndex > index ? 'is-passed' : ''}>
          {index > 0 && <span className="stepper-beam" aria-hidden="true"><i /></span>}
          <button type="button" onClick={() => navigate(step.key)} aria-current={active ? 'step' : undefined}>
            <span className="stepper-node">{done ? <Check size={13} strokeWidth={3} /> : index_home}</span>
            <span className="stepper-label">{step.label}</span>
            <span className="stepper-hint">{step.hint}</span>
          </button>
        </li>;
      })}
    </ol>
    <span className="stepper-track" aria-hidden="true"><i /></span>
  </nav>;
}
