import { useRef } from 'react';
import { X } from 'lucide-react';
import MorphCard from './MorphCard';
import { planDays, planFields, type PlanStep } from './planFromContext';
import { StrategyEvidence, evidenceLines } from './StrategyEvidence';

const labels = ['Первый шаг', 'Расширение', 'Устойчивый результат'];
const artwork = planDays.map((days, index) => ({
  src: `/plan/ribbon-${days}.webp`,
  alt: ['Запутанная лента: разобраться в процессе', 'Лента расправляется: улучшить процесс', 'Свободный путь: закрепить улучшение'][index],
}));

export function PlanCard({ days, step, loading, failed, save }: {
  days: typeof planDays[number];
  step?: PlanStep;
  loading: boolean;
  failed: boolean;
  save: (lines: string[]) => void;
}) {
  const index = planDays.indexOf(days);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!step) return <article className="plan-task-card plan-card-placeholder" data-state={loading ? 'loading' : failed ? 'error' : 'empty'} aria-label={`${days} дней — ${loading ? 'загрузка' : 'план ещё не сформирован'}`}>
    <img src={artwork[index].src} width={1024} height={1536} alt="" className="plan-placeholder-art" />
    <header><h2>{days} дней</h2><p>{labels[index]}</p></header>
    <div className="plan-placeholder-body">
      <div className="plan-placeholder-lines" aria-hidden="true"><i /><i /><i /></div>
      <p>{loading ? 'Собираем задачи…' : failed ? 'Не удалось сформировать задачи' : 'Задачи появятся после формирования'}</p>
    </div>
  </article>;

  const fields = planFields(step.detail);
  const action = fields.action || step.title;
  const lines = [`${days} дней · ${step.detail}`, ...(step.source ? [`Файл: ${step.source}`] : []), ...evidenceLines(step.citations ?? [])];
  return <article className="plan-task-card" data-state="ready" aria-label={`План на ${days} дней`}>
    <MorphCard className="plan-morph-card" width="100%" height="var(--plan-card-height)" fontHref={null}
      title={`${days} дней`} author={labels[index]} synopsis={action}
      scenes={[...artwork.slice(index), ...artwork.slice(0, index)]}
      stats={[
        { value: `${days} дн.`, label: 'горизонт' },
        { value: step.citations?.length ? String(step.citations.length) : '—', label: 'источники' },
        { value: 'Черновик', label: 'статус' },
        { value: step.citations?.length ? 'AI' : 'Файлы', label: 'основа', restOnly: true },
      ]}
      resumeLabel="Подробнее" onResume={() => dialog.current?.showModal()} />
    <dialog ref={dialog} className="plan-detail" aria-labelledby={`plan-title-${days}`}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <button type="button" className="dialog-close" aria-label="Закрыть задачу" onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
      <p className="plan-detail-period">{days} дней · {labels[index]}</p>
      <h2 id={`plan-title-${days}`}>План на {days} дней</h2>
      {fields.action ? <dl>{[
        ['Действие', fields.action], ['Моя работа', fields.work], ['Метрика', fields.metric], ['Опора', fields.basis],
      ].filter(([, text]) => text).map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
        : <p className="plan-detail-text">{step.detail}</p>}
      {step.source && <p className="plan-detail-source">Файл: {step.source}</p>}
      {step.citations?.length ? <StrategyEvidence citations={step.citations} /> : null}
      <button type="button" className="action" onClick={() => { dialog.current?.close(); save(lines); }}>Сохранить задачу</button>
    </dialog>
  </article>;
}
