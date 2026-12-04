import { useEffect, useRef, useState } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import { getContextDocuments } from './ContextUploads';
import type { ContextDocument } from './contextFiles';
import { draftFromContext, planDays, type PlanStep } from './planFromContext';
import { Action } from './ui';
import type { SavedArtifact } from './Workspace';
import { evidenceLines, type StrategySection } from './StrategyEvidence';

import { PlanCard } from './PlanCard';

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
  const [reload, setReload] = useState(0);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    getContextDocuments(signedIn)
      .then(result => { if (active) setDocuments(result); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; request.current?.abort(); };
  }, [signedIn, reload]);

  const materials = documents?.length ?? 0;
  const docsKey = (documents ?? []).map(document => document.id + ':' + document.name).join(',');
  const signature = role.trim() + '|' + focus + '|' + docsKey;
  const hasContext = Boolean(role.trim() || focus.trim());
  const canGenerate = Boolean(documents) && (materials > 0 || signedIn && hasContext);

  async function generate() {
    if (!canGenerate || !documents || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setPending(true);
    setSteps([]);
    setGenerated(false);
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
        if (controller.signal.aborted) return;
        if (!response.ok) throw new Error(result.error || 'Не удалось сформировать план.');
        if (!Array.isArray(result.sections) || result.sections.length !== 3 || result.sections.some((section: StrategySection) => typeof section?.text !== 'string' || !section.text.trim())) throw new Error('Ответ плана неполный. Попробуй сформировать его ещё раз.');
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
    }
  }

  useEffect(() => {
    if (!documents || !canGenerate) return;
    const current = signature;
    if (planFor === current && steps.length) return;
    setSteps([]);
    setGenerated(false);
    void generate();
    return () => { request.current?.abort(); request.current = null; };
  }, [documents, signature]);
  const currentSteps = documents && planFor === signature && !pending ? steps : [];
  const entries = currentSteps.flatMap(step => [
    step.days + ' дней · ' + step.detail + (step.source ? '\nФайл: ' + step.source : ''),
    ...evidenceLines(step.citations ?? []),
  ]);
  if (generated && documents?.length) entries.push('Файлы для плана: ' + documents.map(document => document.name).join(', '));
  const source: SavedArtifact['source'] = generated ? 'generated' : 'context';

  return <>
    <header className="plan-head">
      <span className="plan-step">Шаг 4 из 5</span>
      <h1>План действий на 90 дней</h1>
      <p className="plan-lead">От первого изменения к устойчивому результату. Задачи соберём по твоей роли и материалам — с метриками и опорой на стратегию.</p>
    </header>

    {documents && (materials > 0 || hasContext) && <div className="plan-materials">
      <span className="plan-materials-label">Контекст</span>
      {documents.map(document => <span className="chip" key={document.id}>{document.name}</span>)}
      {role.trim() && <span className="chip">Роль с шага 2</span>}
      {focus && <span className="chip">Изменение с шага 3</span>}
      <button type="button" className="link-button" onClick={upload}>Управлять файлами</button>
      {currentSteps.length > 0 && <button type="button" className="link-button plan-regen" onClick={() => void generate()}>Сформировать заново</button>}
    </div>}

    {documents && !canGenerate && <section className="panel plan-nocontext">
      <h2>Нужен контекст</h2>
      <p>{signedIn ? 'Опиши роль на шаге 2 или добавь файл с задачами, целями или заметками.' : 'Добавь файл с задачами, целями или заметками. В деморежиме черновик составляется по файлам.'}</p>
      <div className="actions"><Action icon={Upload} onClick={upload}>Добавить контекст</Action></div>
    </section>}
    <div className="plan-board" aria-busy={!documents && !error || pending}>
      {planDays.map(days => <PlanCard key={days} days={days}
        step={currentSteps.find(step => step.days === days)}
        loading={!documents && !error || pending} failed={Boolean(error)}
        save={lines => save('Задачи', lines, source)} />)}
    </div>
    {(!documents && !error || pending) && <p className="plan-pending" role="status">
      {!documents ? 'Загружаем контекст…' : 'AI Стратег формирует план. Задачи появятся в карточках после получения ответа.'}
    </p>}
    {error && <p className="plan-error" role="alert">{error}</p>}

    <div className="actions">
      {!documents && error && <Action onClick={() => { setError(''); setReload(value => value + 1); }}>Повторить загрузку</Action>}
      {!pending && currentSteps.length === 0 && canGenerate && <Action onClick={() => void generate()}>{error ? 'Повторить формирование' : 'Сформировать план'}</Action>}
      {currentSteps.length > 0 && <Action secondary icon={Sparkles} onClick={() => discuss(entries.join('\n'))}>Обсудить с AI</Action>}
      <Action secondary onClick={next}>Перейти к шагу 5</Action>
      {currentSteps.length > 0 && <Action onClick={() => save('Задачи', entries, source)}>Зафиксировать всё</Action>}
    </div>
  </>;
}
