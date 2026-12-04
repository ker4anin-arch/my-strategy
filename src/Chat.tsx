import { useEffect, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import type { StrategySection } from './StrategyEvidence';

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string };

const samples = [
  'С чего начать на этой неделе?',
  'Что изменится в моей работе?',
  'Какие главные риски?',
  'Как показать результат руководителю?',
];

function newId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function Chat({ role, focus, messages, setMessages, initial, onClose }: {
  role: string;
  focus: string;
  messages: ChatMessage[];
  setMessages: (updater: ChatMessage[] | ((previous: ChatMessage[]) => ChatMessage[])) => void;
  initial?: string;
  onClose: () => void;
}) {

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const [input, setInput] = useState(initial ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function send() {
    const question = input.trim();
    if (!question || pending) return;
    const userMessage: ChatMessage = { id: newId(), role: 'user', text: question };
    const history = messages.slice(-4).map(message => (message.role === 'user' ? 'Вопрос: ' : 'Ответ: ') + message.text).join('\n');
    const nextMessages = [...messages, userMessage];
    setMessages(previous => [...previous, userMessage]);
    setInput('');
    setError('');
    setPending(true);
    try {
      const body = JSON.stringify({
        stage: 'prism',
        text: (question + (history ? '\nКонтекст диалога:\n' + history : '')).slice(0, 5900),
        context: (role + ' ' + focus).trim().slice(0, 5900),
      });
      let response = await fetch('/api/strategist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
        body,
      });
      if (response.status === 429 || response.status >= 500) {
        await new Promise(resolve => setTimeout(resolve, 1200));
        response = await fetch('/api/strategist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
          body,
        });
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Не удалось получить ответ.');
      const answer = (result.sections as StrategySection[]).map(section => section.text).join('\n\n');
      setMessages(previous => [...previous, { id: newId(), role: 'assistant', text: answer }]);
    } catch (failure) {
      setError(failure instanceof Error && !/fetch|network/i.test(failure.message) ? failure.message : 'Не удалось связаться с сервером. Проверь соединение и повтори.');
    } finally {
      setPending(false);
    }
  }

  return <aside className="chat-drawer" role="dialog" aria-modal="true" aria-label="Диалог с AI Стратегом">
    <header className="chat-drawer-head">
      <div>
        <span className="plan-step">AI Стратег</span>
        <h2>Диалог</h2>
      </div>
      <button type="button" className="chat-close" onClick={onClose} aria-label="Закрыть диалог"><X size={16} /></button>
    </header>

    {messages.length === 0
      ? <section className="panel chat-empty">
        <p className="chat-empty-title"><Sparkles size={16} />С чего начнём?</p>
        <p className="chat-empty-hint">Стратег помнит роль со шага 2 и выбранное изменение со шага 3. Выбери вопрос или напиши свой.</p>
        <div className="thread-samples">
          {samples.map(sample => <button type="button" key={sample} className="chip" onClick={() => setInput(sample)}>{sample}</button>)}
        </div>
      </section>
      : <div className="chat-thread" aria-live="polite">
        {messages.map(message => <div key={message.id} className={'chat-bubble ' + (message.role === 'user' ? 'is-user' : 'is-bot')}>
          {message.text}
        </div>)}
        {pending && <div className="chat-bubble is-bot is-pending">Стратег думает…</div>}
      </div>}

    {error && <p className="plan-error" role="alert">{error}</p>}

    <div className="stage-chat-composer">
      <label className="thread-composer-label" htmlFor="chat-question">Сообщение стратегу</label>
      <div className="thread-composer-row">
        <textarea
          id="chat-question"
          rows={2}
          value={input}
          onChange={event => setInput(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }}
          placeholder="Например: что мне сделать в первую неделю, чтобы это заметили?"
        />
        <button type="button" className="action" disabled={!input.trim() || pending} onClick={() => void send()}>
          <Send size={15} />{pending ? 'Отправляю…' : 'Отправить'}
        </button>
      </div>
    </div>
  </aside>;
}
