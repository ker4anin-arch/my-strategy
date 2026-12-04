import { useEffect, useRef, useState } from 'react';
import { Flag, Sparkles, Target, Upload, Zap } from 'lucide-react';
import { getContextDocuments } from './ContextUploads';
import type { ContextDocument } from './contextFiles';
import { draftFromContext, planDays, type PlanStep } from './planFromContext';
import { Action, Artwork, Heading } from './ui';
import type { SavedArtifact } from './Workspace';
import { evidenceLines, StrategyEvidence, type StrategySection } from './StrategyEvidence';

function planFields(text: string) {
  const grab = (label: string) => {
    const match = new RegExp('^\\s*' + label + '\\s*:\\s*(.+)$', 'im').exec(text);
    return match?.[1]?.trim() ?? '';
  };
  return { action: grab('Действие'), work: grab('Моя работа'), metric: grab('Метрика'), basis: grab('Опора') };
}
export function Plan({ signedIn, role, focus, save, show, upload, next, discuss, steps, setSteps, generated, setGenerated }: {
  signedIn: boolean;
  role: string;
  focus: string;
  discuss: (text: string) => void;
  save: (kind: string, lines: string[], source?: SavedArtifact['source']) => void;
  show: (title: string, lines: string[]) => void;
  upload: () => void;
  next: () => void;
  steps: PlanStep[];
  setSteps: (steps: PlanStep[]) => void;
  generated: boolean;
  setGenerated: (value: boolean) => void;
}) {
  const [documents, setDocuments] = useState<ContextDocument[]>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    getContextDocuments(signedIn)
      .then(result => { if (active) setDocuments(result); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; request.current?.abort(); };
  }, [signedIn]);

  async function generate() {
    if (!documents?.length || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setPending(true);
    try {
      if (signedIn) {
        const status = await fetch('/api/strategist', { signal: controller.signal });
        if (!status.ok) throw new Error('Не удалось проверить подключение к AI Стратегу.');
        const availability = await status.json();
        if (!availability.knowledgeReady) throw new Error('План недоступен, пока не загружена база Стратегии 2029.');
        if (!availability.configured) throw new Error('Для плана по Стратегии 2029 нужно подключить GigaChat.');
        const response = await fetch('/api/strategist', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
          body: JSON.stringify({
            stage: 'plan',
            text: 'Составь план на 30, 60 и 90 дней из загруженных материалов.' + (focus ? ' Выбранное изменение: ' + focus : '') + ' В каждом разделе обоснуй действие конкретным содержимым файла и укажи имя файла.',
            context: role,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Не удалось сформировать план.');
        setSteps((result.sections as StrategySection[]).map((section, index) => ({
          days: planDays[index],
          title: section.text.split(/\n/)[0].slice(0, 150),
          detail: section.text,
          citations: section.citations,
        })));
        setGenerated(true);
        return;
      }
      setSteps(draftFromContext(documents));
      setGenerated(false);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Не удалось сформировать план.');
    } finally {
      if (!controller.signal.aborted) setPending(false);
      if (request.current === controller) request.current = null;
    }
  }

  const entries = steps.flatMap(step => [
    step.days + ' дней · ' + step.detail + (step.source ? '\nФайл: ' + step.source : ''),
    ...evidenceLines(step.citations ?? []),
  ]);
  if (generated && documents?.length) entries.push('Файлы для плана: ' + documents.map(document => document.name).join(', '));
  const storageSource = generated ? 'generated' : 'context';
  return <>
    <Heading badge="Шаг 4 из 5" accent="План действий" end="на 90 дней" description="Сформируй план изменений на основе загруженных материалов." />
    {!documents ? <section className="panel plan">
      {error ? <p role="alert">{error}</p> : <p role="status">Загружаем контекст…</p>}
      <div className="actions"><Action secondary icon={Upload} onClick={upload}>Открыть загрузку контекста</Action></div>
    </section> : documents.length === 0 ? <section className="panel plan">
      <h2>Сначала загрузи контекст</h2>
      <p>Добавь файл с задачами, целями или заметками. По нему можно будет составить план на 30, 60 и 90 дней.</p>
      <div className="actions"><Action icon={Upload} onClick={upload}>Загрузить контекст</Action></div>
    </section> : <>
      <div className="split">
        <section className={'panel plan' + (steps.length === 0 ? ' is-empty' : '')}><h2>Мой план</h2>
          {steps.length === 0 ? <p>{signedIn ? 'При подключённом GigaChat содержимое файлов отправится в модель для составления плана.' : 'Сформируй черновик по фрагментам файлов.'}</p> : <>
            <p className="plan-provenance">{generated ? 'Черновик с источниками Стратегии 2029' : 'Черновик по файлам · без сверки со стратегией'}{focus ? ' · Изменение: ' + focus.slice(0, 120) : ''}</p>
            <div className="three-columns">{steps.map((step, index) => {
              const Icon = [Zap, Target, Flag][index];
              const fields = planFields(step.detail);
              const russian = /[А-Яа-яЁё]/.test(fields.action);
              const title = russian ? fields.action : (fields.work ? fields.work.split(/[.;]/)[0] : step.title);
              return <div key={step.days} className="plan-card"><h3><Icon />{step.days} дней</h3>
                <button type="button" className="mini plan-task" onClick={() => show(step.days + ' дней', [step.detail, ...(step.source ? ['Файл: ' + step.source] : [])])}>
                  <strong>{title}</strong>
                  {fields.work && <span className="plan-work">{fields.work}</span>}
                  {fields.metric ? <span className="plan-metric">Метрика: {fields.metric}</span> : <span className="plan-metric muted">Метрика не указана</span>}
                  {fields.basis && <span className="plan-basis">Опора: {fields.basis}</span>}
                  {step.source && <span className="chip">{step.source}</span>}
                </button>
                {step.citations?.length ? <details className="mini plan-evidence">
                  <summary>Опора в стратегии · {step.citations.length}</summary>
                  <StrategyEvidence citations={step.citations} />
                </details> : null}
              </div>;
            })}</div>
          </>}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            {pending ? <p role="status">Составляем план по файлам…</p> :
              <Action secondary={steps.length > 0} onClick={() => void generate()}>{steps.length ? 'Сформировать заново' : 'Сформировать план'}</Action>}
          </div>
        </section>
        <aside className="panel side-card"><Artwork /><h2>Материалы плана</h2>
          <ul>
            {documents.map(document => <li key={document.id}>{document.name}</li>)}
            {role.trim() && <li>Роль с шага 2: {role.trim().slice(0, 90)}{role.trim().length > 90 ? '…' : ''}</li>}
            {focus && <li>Изменение с шага 3: {focus.slice(0, 90)}{focus.length > 90 ? '…' : ''}</li>}
          </ul>
          <button type="button" className="chip" onClick={upload}>Управлять файлами</button>
        </aside>
      </div>
      {steps.length > 0 && <div className="actions">
        <Action onClick={() => save('Задачи', entries, storageSource)}>Зафиксировать в задачах</Action>
        <Action secondary icon={Sparkles} onClick={() => discuss(entries.join('\n'))}>Обсудить с AI-стратегом</Action>
        <Action secondary onClick={next}>Перейти к шагу 5</Action>
      </div>}
    </>}
    {steps.length === 0 && <div className="actions"><Action secondary onClick={next}>Перейти к шагу 5</Action></div>}
  </>;
}
