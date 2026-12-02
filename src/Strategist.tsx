import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Action } from './ui';

const prompts = {
  understand: ['Что разобрать?', 'Объясни четыре ключевых смысла Стратегии 2029 на примере работы команды.'],
  context: ['Что уточнить о моей роли?', 'Помоги понять мой вклад в стратегию и задай вопросы, если контекста не хватает.'],
  reflect: ['Что переосмыслить?', 'Где можно усилить мой вклад и что может помешать изменениям?'],
  prism: ['Запрос из Стратегической призмы', ''],
  plan: ['Какие изменения запланировать?', 'Предложи план изменений на 30, 60 и 90 дней для моей роли.'],
  team: ['Цель, задачи и ограничения команды', ''],
} as const;

export type StrategistStage = keyof typeof prompts;
type Section = { title: string; text: string };

export function Strategist({ stage, role, prompt, team, save }: {
  stage: StrategistStage;
  role: string;
  prompt: string;
  team: string[];
  save: (kind: string, lines: string[]) => void;
}) {
  const [label, initialText] = prompts[stage];
  const [text, setText] = useState<string>(initialText);
  const [configured, setConfigured] = useState<boolean>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sections, setSections] = useState<Section[]>([]);
  const request = useRef<AbortController | null>(null);
  const submittedText = stage === 'prism' ? prompt : text;

  useEffect(() => {
    const status = new AbortController();
    fetch('/api/strategist', { signal: status.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(result => setConfigured(result.configured === true))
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
  }, [submittedText, role, team]);

  async function submit() {
    if (!submittedText.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    setSections([]);
    const context = stage === 'team'
      ? 'Выбранные роли: ' + (team.join(', ') || 'пока не выбраны')
      : stage === 'understand' ? '' : role;
    try {
      const response = await fetch('/api/strategist', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
        body: JSON.stringify({ stage, text: submittedText.trim(), context }),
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

  return <section className="panel strategist" aria-labelledby="strategist-heading">
    <h2 id="strategist-heading"><Sparkles aria-hidden="true" /> AI Стратег</h2>
    <p>{configured === false ? 'Для ответов AI Стратега нужно настроить ключ GigaChat.' : 'Запрос и указанный контекст отправляются в GigaChat. Для этого прототипа используй демонстрационные данные.'}</p>
    <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      {stage === 'prism'
        ? <p>AI Стратег использует запрос из формы выше, описание твоей роли и примеры рабочих материалов.</p>
        : <><label htmlFor="strategist-input">{label}</label>
          <textarea id="strategist-input" value={text} onChange={event => setText(event.target.value)} maxLength={2000} required rows={2} /></>}
      <div className="actions">
        {configured !== false && !pending && <Action type="submit">{sections.length ? 'Запросить заново' : 'Запросить AI Стратега'}</Action>}
        {pending && <p role="status">AI Стратег готовит ответ…</p>}
      </div>
    </form>
    {error && <p role="alert">{error}</p>}
    {sections.length > 0 && <div className="strategist-answer" aria-live="polite">
      <h3>Черновик от AI Стратега</h3>
      {sections.map(section => <article key={section.title}><h4>{section.title}</h4><p>{section.text}</p></article>)}
      <Action secondary onClick={() => save(stage === 'team' ? 'Пространства' : stage === 'plan' ? 'Задачи' : 'Заметки',
        sections.map(section => section.title + '\n' + section.text))}>Сохранить черновик</Action>
    </div>}
  </section>;
}
