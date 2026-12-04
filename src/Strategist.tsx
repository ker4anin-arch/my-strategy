import { useEffect, useRef, useState } from 'react';
import { Action } from './ui';
import { evidenceLines, StrategyEvidence, type StrategySection } from './StrategyEvidence';

type Turn = { question: string; answer: string };

export function Strategist({ role, prompt, save, onAnswer }: {
  role: string;
  prompt: string;
  save: (lines: string[]) => void;
  onAnswer?: (sections: StrategySection[]) => void;
}) {
  const [status, setStatus] = useState<{ configured: boolean; knowledgeReady: boolean }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sections, setSections] = useState<StrategySection[]>([]);
  const [thread, setThread] = useState<Turn[]>([]);
  const [followUp, setFollowUp] = useState('');
  const [followPending, setFollowPending] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/strategist', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(result => setStatus(result))
      .catch(() => {
        if (!controller.signal.aborted) setError('Сервер AI Стратега недоступен. Попробуй отправить запрос позже.');
      });
    return () => { controller.abort(); request.current?.abort(); };
  }, []);

  useEffect(() => {
    request.current?.abort();
    request.current = null;
    setPending(false);
    setSections([]);
    setThread([]);
    setError('');
  }, [prompt, role]);

  async function ask(text: string): Promise<StrategySection[] | null> {
    const controller = new AbortController();
    request.current = controller;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch('/api/strategist', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
          body: JSON.stringify({ stage: 'prism', text, context: role }),
        });
        const result = await response.json();
        if (response.ok) return result.sections as StrategySection[];
        const retryable = response.status >= 500 || response.status === 429;
        if (!retryable || attempt === 1) {
          if (!controller.signal.aborted) setError(result.error || 'Не удалось получить ответ. Повтори запрос.');
          return null;
        }
      } catch (failure) {
        if (controller.signal.aborted) return null;
        if (attempt === 1) {
          setError('Не удалось связаться с сервером. Проверь соединение и повтори запрос.');
          return null;
        }
      }
    }
    return null;
  }

  async function submit() {
    if (!prompt.trim() || request.current) return;
    setPending(true);
    setError('');
    setSections([]);
    setThread([]);
    const result = await ask(prompt.trim());
    request.current = null;
    setPending(false);
    if (result?.length) {
      setSections(result);
      onAnswer?.(result);
    }
  }

  async function sendFollowUp() {
    const question = followUp.trim();
    if (!question || followPending || !sections.length) return;
    setFollowPending(true);
    setError('');
    const previous = sections.map(section => section.title + ': ' + section.text).join('\n').slice(0, 2500);
    const result = await ask('Вопрос по предыдущему выводу: ' + question + '\nПредыдущий вывод:\n' + previous);
    request.current = null;
    setFollowPending(false);
    if (result?.length) {
      setThread(previousThread => [...previousThread, { question, answer: result.map(section => section.text).join(' ') }]);
      setFollowUp('');
    }
  }

  if (status?.configured === false) return null;
  if (status && !status.knowledgeReady) {
    return <p className="strategy-status">Запросы недоступны, пока не загружена база Стратегии 2029.</p>;
  }

  return <div className="strategist">
    {status?.configured && <>
      <p>В модель отправятся запрос, описание роли и содержимое загруженных файлов.</p>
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
    {sections.length > 0 && <div className="strategist-thread">
      {thread.map((turn, index) => <div className="thread-turn" key={turn.question + index}>
        <p className="thread-question">{turn.question}</p>
        <p className="thread-answer">{turn.answer}</p>
      </div>)}
      <div className="thread-composer">
        <label className="thread-composer-label" htmlFor="thread-question">Уточнить у AI Стратега</label>
        <div className="thread-composer-row">
          <textarea
            id="thread-question"
            rows={2}
            value={followUp}
            onChange={event => setFollowUp(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendFollowUp(); } }}
            placeholder="Например: с чего начать на этой неделе и как измерить результат?"
          />
          <button type="button" className="action" disabled={!followUp.trim() || followPending} onClick={() => void sendFollowUp()}>
            {followPending ? 'Спрашиваю…' : 'Спросить'}
          </button>
        </div>
        <div className="thread-samples">
          {['С чего начать на этой неделе?', 'Как измерить результат?', 'Какие главные риски?'].map(sample =>
            <button type="button" key={sample} className="chip" onClick={() => setFollowUp(sample)}>{sample}</button>)}
        </div>
      </div>
    </div>}
  </div>;
}
