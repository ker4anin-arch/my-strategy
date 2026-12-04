import { useEffect, useRef, useState } from 'react';
import { Flag, Sparkles, Target, Upload, Zap } from 'lucide-react';
import { getContextDocuments } from './ContextUploads';
import type { ContextDocument } from './contextFiles';
import { draftFromContext, planDays, type PlanStep } from './planFromContext';
import { Action } from './ui';
import type { SavedArtifact } from './Workspace';
import { evidenceLines, StrategyEvidence, type StrategySection } from './StrategyEvidence';

const dayHints = ['быстрый эффект', 'закрепление', 'новая норма'];

let runningKey: string | null = null;

function planFields(text: string) {
  const grab = (label: string) => {
    const match = new RegExp('^\\s*' + label + '\\s*:\\s*(.+)$', 'im').exec(text);
    return match?.[1]?.trim() ?? '';
  };
  return { action: grab('Действие'), work: grab('Моя работа'), metric: grab('Метрика'), basis: grab('Опора') };
}

export function Plan({ signedIn, role, focus, save, upload, next, discuss, steps, setSteps, generated, setGenerated, planFor, setPlanFor }: {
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
  planFor: string;
  setPlanFor: (value: string) => void;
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

  const materials = documents?.length ?? 0;
  const docsKey = (documents ?? []).map(document => document.id + ':' + document.name).join(',');
  const signature = role.trim() + '|' + focus + '|' + docsKey;
  const hasContext = Boolean(role.trim() || focus.trim());
  const canGenerate = Boolean(documents) && (materials > 0 || hasContext);

  async function generate() {
    if (!canGenerate || !documents || request.current) return;
    runningKey = signature;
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
        if (!availability.configured) throw new Error('Для плана по Стратегии 2029 нужно подключить модель.');
        const response = await fetch('/api/strategist', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
          body: JSON.stringify({
            stage: 'plan',
            text: (materials
              ? 'Составь план на 30, 60 и 90 дней из загруженных материалов.'
              : 'Составь план на 30, 60 и 90 дней по описанию роли.')
              + (focus ? ' Выбранные направления (учти все, каждое должно попасть в свой период): ' + focus.split('; ').map((item, index) => (index + 1) + ') ' + item).join(' ') : '')
              + (materials
                ? ' В каждом разделе обоснуй действие конкретным содержимым файла и укажи имя файла.'
                : ' Файлов нет — не выдумывай имена, опирайся на роль и стратегию.'),
            context: role.slice(0, 5900),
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
        setPlanFor(signature);
        return;
      }
      setSteps(draftFromContext(documents));
      setGenerated(false);
      setPlanFor(signature);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Не удалось сформировать план.');
    } finally {
      if (!controller.signal.aborted) setPending(false);
      if (request.current === controller) request.current = null;
      if (runningKey === signature) runningKey = null;
    }
  }

  useEffect(() => {
    if (!documents || !canGenerate) return;
    const current = signature;
    if (planFor === current && steps.length) return;
    if (runningKey === current) return;
    setSteps([]);
    setGenerated(false);
    void generate();
  }, [documents]);
  const entries = steps.flatMap(step => [
    step.days + ' дней · ' + step.detail + (step.source ? '\nФайл: ' + step.source : ''),
    ...evidenceLines(step.citations ?? []),
  ]);
  if (generated && documents?.length) entries.push('Файлы для плана: ' + documents.map(document => document.name).join(', '));
  const source: SavedArtifact['source'] = generated ? 'generated' : 'context';

  return <>
    <header className="plan-head">
      <span className="plan-step">Шаг 4 из 5</span>
      <h1>План действий на 90 дней</h1>
      <p className="plan-lead">Три шага из твоих материалов: что делаем, что меняется в работе, по какой метрике проверяем и на что опираемся в Стратегии 2029.</p>
    </header>

    {documents && documents.length > 0 && <div className="plan-materials">
      <span className="plan-materials-label">Материалы</span>
      {documents.map(document => <span className="chip" key={document.id}>{document.name}</span>)}
      {role.trim() && <span className="chip">Роль с шага 2</span>}
      {focus && <span className="chip">Изменение с шага 3</span>}
      <button type="button" className="link-button" onClick={upload}>Управлять файлами</button>
      {steps.length > 0 && <button type="button" className="link-button plan-regen" onClick={() => void generate()}>Сформировать заново</button>}
    </div>}

    {!documents ? <section className="panel"><p role="status">Загружаем контекст…</p></section>
      : documents.length === 0 && !hasContext ? <section className="panel plan-nocontext">
        <h2>Нужен контекст</h2>
        <p>Добавь файл с задачами, целями или заметками — план соберём из него, а не из общих слов.</p>
        <div className="actions"><Action icon={Upload} onClick={upload}>Загрузить контекст</Action></div>
      </section>
        : <div className="plan-board">
          {planDays.map((days, index) => {
            const step = steps.find(item => item.days === days);
            const fields = step ? planFields(step.detail) : null;
            const Icon = [Zap, Target, Flag][index];
            return <article className={'plan-col' + (step ? '' : ' is-blank')} key={days}>
              <header className="plan-col-head">
                <h2><Icon size={15} strokeWidth={2.4} />{days} дней</h2>
                <span>{dayHints[index]}</span>
              </header>
              {step ? <>
                <div className="plan-field"><span>Действие</span><p>{fields?.action || step.title}</p></div>
                <div className="plan-field"><span>Моя работа</span><p>{fields?.work || '—'}</p></div>
                <div className="plan-field"><span>Метрика</span><p className={fields?.metric ? '' : 'is-muted'}>{fields?.metric || 'не указана'}</p></div>
                {fields?.basis && <div className="plan-field"><span>Опора в материалах</span><p>{fields.basis}</p></div>}
                <footer className="plan-col-foot">
                  {step.source && <span className="chip">{step.source}</span>}
                  {step.citations?.length ? <details className="plan-evidence">
                    <summary>Опора в стратегии · {step.citations.length}</summary>
                    <StrategyEvidence citations={step.citations} />
                  </details> : null}
                  <button type="button" className="link-button" onClick={() => save('Задачи', [days + ' дней · ' + step.detail], source)}>В задачи</button>
                </footer>
              </> : <div className="plan-blank">
                <i /><i /><i />
                <p>{pending ? 'Формируем…' : 'Появится после формирования'}</p>
              </div>}
            </article>;
          })}
        </div>}

    {steps.length > 0 && planFor !== signature && <p className="plan-stale">Входные данные изменились — план требует обновления и уже собирается заново.</p>}
    {error && <p className="plan-error" role="alert">{error}</p>}

    <div className="actions">
      {pending
        ? <p className="plan-pending" role="status">Составляем план по материалам… около 40 секунд</p>
        : steps.length === 0 && canGenerate && <Action onClick={() => void generate()}>Сформировать план</Action>}
      {steps.length > 0 && <Action secondary icon={Sparkles} onClick={() => discuss(entries.join('\n'))}>Обсудить с AI</Action>}
      <Action secondary onClick={next}>Перейти к шагу 5</Action>
      {steps.length > 0 && <Action onClick={() => save('Задачи', entries, source)}>Зафиксировать всё</Action>}
    </div>
  </>;
}
