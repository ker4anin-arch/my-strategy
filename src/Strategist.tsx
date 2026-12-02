import { useEffect, useRef, useState } from 'react';
import { Action } from './ui';
import { evidenceLines, StrategyEvidence, type StrategySection } from './StrategyEvidence';

export function Strategist({ role, prompt, save }: {
  role: string;
  prompt: string;
  save: (lines: string[]) => void;
}) {
  const [status, setStatus] = useState<{ configured: boolean; knowledgeReady: boolean }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sections, setSections] = useState<StrategySection[]>([]);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const status = new AbortController();
    fetch('/api/strategist', { signal: status.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(result => setStatus(result))
      .catch(() => {
        if (!status.signal.aborted) setError('Сервер AI Стратега недоступен. Попробуй отправить запрос позже.');
      });
    return () => { status.abort(); request.current?.abort(); };
  }, []);

  useEffect(() => {
    request.current?.abort();
    request.current = null;
    setPending(false);
    setSections([]);
    setError('');
  }, [prompt, role]);

  async function submit() {
    if (!prompt.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    setSections([]);
    try {
      const response = await fetch('/api/strategist', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
        body: JSON.stringify({ stage: 'prism', text: prompt.trim(), context: role }),
      });
      const result = await response.json();
      if (!controller.signal.aborted) {
        if (!response.ok) setError(result.error || 'Не удалось получить ответ.');
        else setSections(result.sections);
      }
    } catch {
      if (!controller.signal.aborted) setError('Не удалось получить ответ. Повтори запрос.');
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  if (status?.configured === false) return null;
  if (status && !status.knowledgeReady) {
    return <p className="strategy-status">Запросы недоступны, пока не загружена база Стратегии 2029.</p>;
  }

  return <div className="strategist">
    {status?.configured && <>
      <p>В GigaChat отправятся запрос, описание роли и содержимое загруженных файлов.</p>
      <div className="actions">
        {pending ? <p role="status">AI Стратег готовит ответ…</p>
          : <button className="action" disabled={!prompt.trim()} onClick={() => void submit()}>
            {sections.length ? 'Запросить заново' : 'Запросить AI Стратега'}
          </button>}
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
    {sections.length > 0 && <div className="strategist-answer" aria-live="polite">
      <h3>Черновик от AI Стратега</h3>
      {sections.map(section => <article key={section.title}><h4>{section.title}</h4><p>{section.text}</p><StrategyEvidence citations={section.citations} /></article>)}
      <Action secondary onClick={() => save(sections.flatMap(section => [section.title + '\n' + section.text, ...evidenceLines(section.citations)]))}>Сохранить черновик</Action>
    </div>}
  </div>;
}
