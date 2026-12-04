import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Check, CircleAlert, CircleCheck, CodeXml, FileText, Layers, List, Megaphone, Send, Sparkles, Sprout, Target, TrendingUp, Triangle, UserRound, UsersRound, Zap } from 'lucide-react';
import { changes, example, opportunities, risks, steps, strategy } from './content';
import { Strategist } from './Strategist';
import { evidenceLines, type StrategySection } from './StrategyEvidence';
import { ContextUploads } from './ContextUploads';
import { Action, Artwork, Checks, Heading, IconTile, InfoRows } from './ui';

export function Home({ start, navigate }: { start: () => void; navigate: (route: string) => void }) {
  return <main className="home">
    <section className="hero">
      <div className="hero-text">
        <h1 tabIndex={-1} className="gradient-text">Моя стратегия</h1>
        <p>Помогает понять Стратегию Сбера 2029, определить свою роль и превратить её в конкретные действия.</p>
        <Action onClick={start}>Первый шаг</Action>
      </div>
      <Artwork />
    </section>
    <section className="panel assistant"><IconTile icon={Sparkles} /><div>
      <h2>AI Стратег</h2>
      <p>Твой персональный помощник. Помогает разобраться<br className="desktop-break" /> в стратегии, примерить её на себя и превратить в план действий.</p>
    </div></section>
    <div className="home-bottom">
      <nav className="panel journey" aria-label="Этапы стратегии">
        {steps.map(step => <button key={step.route} onClick={() => navigate(step.route)}><IconTile icon={step.icon} /><strong>{step.title}</strong></button>)}
      </nav>
      <section className="panel contents"><h2>Что внутри</h2><Checks items={['Ключевые смыслы стратегии', 'Персональные рекомендации', 'План изменений и командный режим']} /></section>
    </div>
  </main>;
}

export function Understand({ next }: { next: () => void }) {
  return <>
    <Heading accent="Пойми ключевые" end="смыслы" description="Разберись, что меняется в Стратегии 2029 и почему это важно для Сбера." />
    <div className="split">
      <div className="strategy-grid">{strategy.map(({ icon, title, text }) => <article className="panel strategy-card" key={title}>
        <IconTile icon={icon} /><div><h2>{title}</h2><p>{text}</p></div>
      </article>)}</div>
      <aside className="panel implications"><h2>Что это значит для моей роли</h2>
        <Checks items={['Смотреть на задачи через ценность для человека', 'Искать, где AI может усиливать работу', 'Думать не только о своей функции, но и о связях с другими командами']} />
      </aside>
    </div>
    <div className="actions centered"><Action onClick={next}>Продолжить</Action></div>
  </>;
}

export function Context({ value, update, next, save, disabled }: { value: string; update: (value: string) => void; next: () => void; save?: () => void; disabled?: boolean }) {
  return <div className="split context-split">
    <div>
      <Heading accent="Примерь стратегию" end="на себя" description="Опиши свою роль, задачи и контекст работы. Это поможет сформировать персональные рекомендации по реализации Стратегии 2029." />
      <form className="panel context-form" id="context-form" onSubmit={event => { event.preventDefault(); next(); }}>
        <h2><label htmlFor="role-context">Опиши свой контекст</label></h2>
        <textarea id="role-context" disabled={disabled} value={value} onChange={event => update(event.target.value)} placeholder={example} maxLength={2000} aria-describedby="context-help" />
        <p id="context-help">Расскажи, чем ты занимаешься, какие задачи решаешь, с кем взаимодействуешь и какой результат создаёшь.</p>
        <details className="mini context-hint">
          <summary>Подсказка: на какие вопросы ответить</summary>
          <ul>
            <li>Какая у тебя роль и за что ты отвечаешь?</li>
            <li>Какие задачи решаешь в обычную неделю?</li>
            <li>С кем и с какими командами взаимодействуешь?</li>
            <li>Какой результат создаёшь и как его измеряют?</li>
          </ul>
        </details>
      </form>
      <div className="actions"><button type="submit" form="context-form" className="action" disabled={disabled}>Продолжить <ArrowRight aria-hidden="true" /></button>{save && <button className="action secondary" type="button" disabled={disabled} onClick={save}>Сохранить контекст</button>}</div>
    </div>
    <aside className="panel side-card"><Artwork icon={UserRound} /><h2>Зачем это нужно?</h2>
      <ul className="icon-list">
        <li><IconTile icon={Zap} />AI Стратег лучше понимает твою деятельность</li>
        <li><IconTile icon={Target} />Рекомендации становятся точнее</li>
        <li><IconTile icon={UsersRound} />Проще увидеть свой вклад в стратегию</li>
      </ul>
    </aside>
  </div>;
}

const generalOpportunities = [
  { icon: TrendingUp, title: 'Уточни, какой результат создаёт твоя работа', text: 'Выбери рабочую задачу и определи, кто получит пользу, когда она будет выполнена.' },
  { icon: Sparkles, title: 'Проверь, где может помочь AI', text: 'Выбери повторяющуюся задачу и сравни качество и время выполнения до и после пилота.' },
  { icon: Layers, title: 'Найди смежную команду', text: 'Проверь, есть ли похожая задача у коллег, и договорись об общем результате.' },
];

export type ReflectEntry = { title: string; text: string };
export type ReflectData = { opportunities: ReflectEntry[]; risks: ReflectEntry[]; directions: { title: string; items: string[] }[] };

const entryIcons = [TrendingUp, Sparkles, Layers];
const riskIcons = [Triangle, CircleAlert, Sprout];
const directionIcons = [Zap, TrendingUp, Layers];

function parseEntries(text: string): ReflectEntry[] {
  const lines = text.split(/\n+/)
    .map(line => line.replace(/^[\s•\-–—*\d.)]+/, "").trim())
    .filter(line => line.length > 12);
  const shaped: ReflectEntry[] = [];
  for (const line of lines) {
    const split = /^([^:—–]{3,80})[:—–]\s*(.+)$/.exec(line);
    if (split) shaped.push({ title: split[1].trim(), text: split[2].trim() });
  }
  if (shaped.length >= 2) return shaped.slice(0, 3);
  const sentences = text.split(/(?<=[.!?])\s+/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length > 15);
  const entries: ReflectEntry[] = [];
  for (let index = 0; index < sentences.length && entries.length < 3; index += 2) {
    const title = sentences[index].replace(/[.!?]+$/, "");
    entries.push({ title: title.slice(0, 90), text: sentences[index + 1] ?? "" });
  }
  return entries;
}

function parseDirections(text: string): { title: string; items: string[] }[] {
  const found: { title: string; items: string[] }[] = [];
  for (const label of ['Начать', 'Продолжить', 'Сократить']) {
    const match = new RegExp(label + '\\s*:\\s*(.+)', 'i').exec(text);
    if (!match) continue;
    const parts = match[1].split(/[;•]/).map(part => part.trim()).filter(Boolean).slice(0, 2);
    if (parts.length) found.push({ title: label, items: parts });
  }
  return found;
}

function parseReflect(sections: { text: string }[]): ReflectData {
  return {
    opportunities: parseEntries(sections[0]?.text ?? ''),
    risks: parseEntries(sections[1]?.text ?? ''),
    directions: parseDirections(sections[2]?.text ?? ''),
  };
}

export function Reflect({ prism, next, role, signedIn, data, setData, cacheKey, setCacheKey }: {
  prism: () => void;
  next: (focus: string) => void;
  role: string;
  signedIn: boolean;
  data: ReflectData | null;
  setData: (value: ReflectData | null) => void;
  cacheKey: string;
  setCacheKey: (value: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<number[]>([0]);

  useEffect(() => {
    if (!signedIn || !role.trim()) return;
    const key = role.trim();
    if (data && cacheKey !== key) { setData(null); return; }
    if (data) return;
    let active = true;
    setPending(true);
    setError('');
    fetch('/api/strategist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' },
      body: JSON.stringify({
        stage: 'reflect',
        text: 'По описанию роли из контекста: где её вклад станет заметнее, какие есть стоперы и три направления — начать, продолжить, сократить. Сделай акцент на ' + ['людях и сообществах', 'процессах и инструментах', 'содержании и знаниях'][Math.floor(Math.random() * 3)] + '. Выбери менее очевидный, но обоснованный угол и не повторяй шаблонные формулировки.',
        context: role,
      }),
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Не удалось собрать рекомендации.');
        return result.sections as { text: string }[];
      })
      .then(sections => {
        if (!active) return;
        const parsed = parseReflect(sections);
        if (parsed.opportunities.length && parsed.directions.length) { setData(parsed); setCacheKey(key); }
        else throw new Error('Ответ модели неполный — показываем пример ниже.');
      })
      .catch(failure => {
        if (!active) return;
        const message = failure instanceof Error && !/fetch|network/i.test(failure.message) ? failure.message : 'Не удалось связаться с сервером. Проверь соединение и повтори.';
        setError(message);
      })
      .finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, [signedIn, role, data, cacheKey, attempt, setData, setCacheKey]);

  const fallback = {
    opportunities: opportunities.map(item => ({ title: item.title, text: item.text })),
    risks: risks.map(item => ({ title: item.title, text: item.text })),
    directions: changes.map(item => ({ title: item.title, items: item.items })),
  };
  const content = data ?? fallback;
  const loading = pending && !data;

  const options = (loading
    ? [{ title: 'Собираю по твоему контексту…', text: 'Около 40 секунд: модель читает роль с шага 2 и базу Стратегии.' }]
    : content.opportunities).map((entry, index) => ({ ...entry, icon: entryIcons[index % entryIcons.length] }));
  const blockers = (loading
    ? [{ title: 'Проверяю риски для твоей роли…', text: '' }]
    : content.risks).map((entry, index) => ({ ...entry, icon: riskIcons[index % riskIcons.length] }));
  const actions = content.directions.map((direction, index) => ({
    icon: directionIcons[index % directionIcons.length],
    title: direction.title,
    items: direction.items.map(item => item.charAt(0).toUpperCase() + item.slice(1)),
  }));

  const chosen = actions.filter((_, index) => picked.includes(index));
  const focus = chosen.map(item => item.title + ': ' + item.items.join(' ')).join('; ');
  const toggle = (index: number) => setPicked(previous => previous.includes(index)
    ? previous.filter(item => item !== index)
    : [...previous, index]);

  if (loading) {
    return <>
      <Heading badge="Шаг 3 из 5" accent="Переосмысли" end="свою деятельность" description="Собираю блоки по твоему описанию роли со шага 2 и по фрагментам Стратегии 2029." />
      <section className="panel reflect-loading" aria-live="polite">
        <p className="aurora-text">Собираю вывод по твоей роли</p>
        <p className="reflect-loading-hint">Читаю описание со шага 2 и фрагменты Стратегии 2029. Обычно 20–40 секунд.</p>
        <div className="loading-rows" aria-hidden="true"><i /><i /><i /></div>
      </section>
    </>;
  }
  return <>
    <Heading badge="Шаг 3 из 5" accent="Переосмысли" end="свою деятельность" description="Всё на этом шаге собрано по твоему описанию роли со шага 2 и по фрагментам Стратегии 2029." />
    {error && <p className="reflect-status" role="status">
      {error} <button type="button" className="link-button" onClick={() => { setData(null); setAttempt(value => value + 1); }}>Собрать заново</button>
    </p>}
    {!data && !loading && <p className="reflect-status">Показан пример, а не результат по твоему контексту. <button type="button" className="link-button" onClick={() => { setData(null); setAttempt(value => value + 1); }}>Попробовать снова</button></p>}
    {data && !error && <p className="reflect-status is-ok">
      Собрано по твоему контексту с шага 2.{' '}
      <button type="button" className="link-button" onClick={() => { setData(null); setAttempt(value => value + 1); }}>Собрать заново</button>
    </p>}
    <div className="strategy-grid">
      <InfoRows heading="Где вклад будет заметен" items={options} />
      <InfoRows heading="Стоперы и риски" items={blockers} />
    </div>
    <section className="panel changes"><h2>Выбери, с чего начнёшь</h2>
      <p className="reflect-hint">Направления собраны из твоей роли. Можно отметить несколько — план соберём из всех.</p>
      <div className="three-columns" role="group" aria-label="Направления для плана">
        {actions.map(({ icon: Icon, title, items }, index) => <button type="button" role="checkbox" aria-checked={picked.includes(index)}
          key={title} className={'mini change-card' + (picked.includes(index) ? ' selected' : '')} onClick={() => toggle(index)}>
          <h3><Icon />{title}</h3>
          <Checks items={items} />
        </button>)}
      </div>
    </section>
    <div className="reflect-next">
      <p>{chosen.length
        ? 'В план попадёт: ' + chosen.map(item => '«' + item.title + '»').join(', ') + '. Дальше соберём шаги на 30, 60 и 90 дней.'
        : 'Отметь хотя бы одно направление — иначе план получится общим, без твоей работы.'}</p>
      <div className="actions">
        <Action onClick={() => next(focus)} disabled={!chosen.length}>Взять в план</Action>
        <Action secondary icon={Sparkles} onClick={prism}>Нужны варианты и риски — в призму</Action>
      </div>
    </div>
  </>;
}
const sources = [
  { icon: List, title: 'Задачи', noun: ['активная', 'активные', 'активных'] },
  { icon: FileText, title: 'Заметки', noun: ['материал', 'материала', 'материалов'] },
  { icon: CalendarDays, title: 'Автопротоколы', noun: ['встреча', 'встречи', 'встреч'] },
  { icon: Zap, title: 'Поток', noun: ['инициатива', 'инициативы', 'инициатив'] },
];

type SavedArtifact = { id: string; kind: string; created_at: string };
type ContextFile = { id: string; name: string; kind: string; summary: string };

function readLocalDocuments(): ContextFile[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem('my-strategy.context-documents.v1') ?? 'null');
    return Array.isArray(saved) ? saved.map((item: { name?: string; kind?: string; summary?: string }, index: number) => ({
      id: 'local-' + index,
      name: typeof item?.name === 'string' && item.name ? item.name : 'Файл ' + (index + 1),
      kind: typeof item?.kind === 'string' ? item.kind : 'text',
      summary: typeof item?.summary === 'string' ? item.summary : '',
    })) : [];
  } catch {
    return [];
  }
}

function plural(count: number, forms: string[]) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

function readLocalArtifacts(): SavedArtifact[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem('my-strategy.v1') ?? 'null');
    const items = Array.isArray(saved?.artifacts) ? saved.artifacts : [];
    return items.map((item: { kind?: string }, index: number) => ({
      id: 'local-' + index,
      kind: typeof item?.kind === 'string' ? item.kind : '',
      created_at: '',
    }));
  } catch {
    return [];
  }
}

export function Prism({ prompt, update, role, focus, show, save, saveAnswer, signedIn, openPlan, editContext }: {
  prompt: string; update: (value: string) => void; role: string; signedIn: boolean; openPlan: () => void; saveAnswer: (lines: string[]) => void;
  focus: string;
  show: (title: string, lines: string[]) => void; save: (kind: string, lines: string[]) => void; editContext: () => void;
}) {
  const [saved, setSaved] = useState<SavedArtifact[] | null>(null);
  const [files, setFiles] = useState<ContextFile[]>([]);
  const [answer, setAnswer] = useState<StrategySection[]>([]);

  useEffect(() => {
    if (!signedIn) {
      setSaved(readLocalArtifacts());
      setFiles(readLocalDocuments());
      return;
    }
    let active = true;
    const headers = { 'X-Strategy-Client': 'workspace' };
    fetch('/api/workspace/artifacts', { headers })
      .then(response => response.ok ? response.json() : Promise.reject(new Error()))
      .then((result: { artifacts?: SavedArtifact[] }) => { if (active) setSaved(result.artifacts ?? []); })
      .catch(() => { if (active) setSaved([]); });
    fetch('/api/workspace/context-documents', { headers })
      .then(response => response.ok ? response.json() : Promise.reject(new Error()))
      .then((result: { documents?: ContextFile[] }) => { if (active) setFiles(result.documents ?? []); })
      .catch(() => { if (active) setFiles([]); });
    return () => { active = false; };
  }, [signedIn]);

  // Рекомендации собираются только из того, что человек реально загрузил и сохранил:
  // никаких заранее написанных примеров и выдуманных приоритетов.
  const advice: { icon: typeof FileText; title: string; text: string }[] = [];
  files.slice(0, 3).forEach(file => {
    advice.push({
      icon: FileText,
      title: 'Разобрать «' + file.name + '»',
      text: (file.summary ? file.summary + '. ' : '') + 'Выдели одно действие и метрику, которую проверишь через месяц.',
    });
  });
  (saved ?? []).slice(0, 2).forEach(item => {
    advice.push({
      icon: Zap,
      title: 'Доработать черновик: ' + item.kind,
      text: (item.created_at ? new Date(item.created_at).toLocaleString('ru-RU') + '. ' : '') + 'Проверь, что у задач есть владелец и срок.',
    });
  });
  if (role.trim()) {
    advice.push({ icon: Target, title: 'Сверить роль с приоритетами', text: role.trim().slice(0, 180) });
  }

  const savedLines = answer.length
    ? answer.flatMap(section => [section.title + '\n' + section.text, ...evidenceLines(section.citations)])
    : advice.map(item => item.title);

  return <>
    <div className="prism-intro">
      <Heading badge={<><Sparkles /> AI Стратег</>} accent="Стратегическая призма" description="Посмотри на свои задачи, заметки и автопротоколы через призму стратегии — и получи рекомендации от AI Стратега." />
      <Artwork icon={Triangle} />
    </div>
    <div className="three-columns prism-grid">
      <section className="panel"><h2>Подключённый контекст</h2>
        <div className="harness"><h3>Мой контекст</h3><div>
          {role.trim()
            ? <><button className="chip" onClick={() => show('Роль', [role])}><UserRound />Роль</button><button className="chip" onClick={editContext}>Изменить</button></>
            : <span className="harness-empty">Роль не заполнена — <button type="button" className="link-button" onClick={editContext}>укажи её на шаге 2</button>.</span>}
          {focus.trim() && <button className="chip" onClick={() => show('Изменение с шага 3', [focus])}><Target />Изменение</button>}
        </div></div>
        <ContextUploads signedIn={signedIn} onPlan={openPlan} />
        {sources.map(({ icon, title, noun }) => {
          const items = (saved ?? []).filter(item => item.kind === title);
          const connected = title !== 'Автопротоколы';
          const count = connected ? items.length : 0;
          const label = !connected ? 'не подключены' : saved === null ? '…' : count + ' ' + plural(count, noun);
          const lines = !connected
            ? ['Автопротоколы пока не подключены — данных нет.']
            : items.length
              ? items.map(item => item.created_at ? new Date(item.created_at).toLocaleString('ru-RU') : 'Сохранено в этом браузере')
              : ['Пока ничего не сохранено.'];
          return <button className="data-row mini" key={title} onClick={() => show(title, lines)}>
            <IconTile icon={icon} /><strong>{title}</strong><small>{label}</small><span aria-hidden="true">›</span>
          </button>;
        })}

      </section>
      <section className="panel"><h2><label htmlFor="strategist-prompt">Запрос в AI Стратег</label></h2>
        <div className="prompt-box">
          <textarea id="strategist-prompt" value={prompt} onChange={event => update(event.target.value)} maxLength={2000} />
          <small>{prompt.length.toLocaleString('ru-RU')} / 2 000</small>
        </div>
        <Strategist role={role} prompt={prompt} save={saveAnswer} onAnswer={setAnswer} />
        {answer.length > 0
          ? answer.map(section => <details className="mini disclosure" key={section.title} open>
            <summary><IconTile icon={CircleCheck} />{section.title}<span className="chevron" aria-hidden="true">›</span></summary>
            <p>{section.text.split(/(?<=[.!?])\s+/)[0]}</p>
          </details>)
          : <p className="advice-empty">
            {(role.trim() ? 'Роль с шага 2: ' + role.trim().slice(0, 140) + (role.trim().length > 140 ? '… ' : '. ') : '')
              + (files.length ? 'Контекст: ' + files.map(file => file.name).join(', ') + '. ' : '')
              + 'Запроси вывод — краткое заключение появится здесь.'}
          </p>}
      </section>
      <section className="panel"><h2>Что делать дальше</h2>
        {advice.length
          ? advice.map(item => <button className="data-row mini recommendation" key={item.title} onClick={() => show(item.title, [item.text])}>
            <IconTile icon={item.icon} /><span>{item.title}</span><span aria-hidden="true">›</span>
          </button>)
          : <p className="advice-empty">Загрузи файл контекста или сохрани черновик — рекомендации появятся из твоих материалов.</p>}
      </section>
    </div>
    <div className="actions">
      {(answer.length > 0 || advice.length > 0) && <>
        <Action icon={CircleCheck} onClick={() => save('Задачи', savedLines)}>Создать задачи</Action>
        <Action secondary icon={FileText} onClick={() => save('Заметки', answer.length ? [prompt, ...savedLines].filter(Boolean) : [prompt, ...advice.map(item => item.title)].filter(Boolean))}>Сохранить в Заметки</Action>
        <Action secondary icon={Zap} onClick={() => save('Поток', savedLines)}>Открыть в Потоке</Action>
        <Action secondary onClick={() => show('Что сохраним', savedLines)}>Показать, что сохраним</Action>
      </>}
    </div>
  </>;
}
const teamRoles = [
  { icon: UsersRound, title: 'Комьюнити' }, { icon: CodeXml, title: 'DevRel' },
  { icon: Megaphone, title: 'Внутренние коммуникации' }, { icon: UserRound, title: 'HRBP' }, { icon: Layers, title: 'Продукт' },
];

export function Team({ selected, toggle, save, share, finish, plan }: {
  selected: string[]; toggle: (title: string) => void; save: (kind: string, lines: string[]) => void;
  share: (lines: string[]) => void; finish: () => void;
  plan: { days: number; detail: string; title: string }[];
}) {
  const planActions = plan.map(step => {
    const action = /Действие:\s*(.+)/i.exec(step.detail)?.[1] ?? step.title;
    return step.days + ' дней: ' + action.slice(0, 120);
  });
  const initiative = planActions.length
    ? [
      'Цель: ' + planActions[0],
      'Следующие шаги: ' + planActions.slice(1).join('; '),
      'Участники: ' + (selected.join(', ') || 'пока не выбраны'),
      'Источник: план со шага 4, роль со шага 2',
    ]
    : [
      'Цель: увеличить использование AI-практик в продуктовых командах',
      'Направления: обмен практиками, поддержка команд, готовые инструменты и материалы',
      'Ближайшие шаги: сформировать рабочую группу, согласовать план, запустить пилот',
      'Участники: ' + (selected.join(', ') || 'пока не выбраны'),
    ];
  return <>
    <Heading badge="Шаг 5 из 5" accent="Объединяй и реализуй" end="вместе" description="Собери коллег вокруг общей инициативы, чтобы вместе превратить идеи в результат." />
    {plan.length > 0 && <section className="panel team-plan-summary">
      <h2>Итог шага 4</h2>
      <ol>{plan.map(step => {
        const action = /Действие:\s*(.+)/i.exec(step.detail)?.[1] ?? step.title;
        return <li key={step.days}><strong>{step.days} дней</strong> — {action.slice(0, 140)}</li>;
      })}</ol>
    </section>}
    <div className="split team-split">
      <section className="panel team"><div className="section-title"><h2>Командное пространство</h2><span className="chip"><Target />Пространства</span></div>
        <div className="team-roles">{teamRoles.map(({ icon, title }) => <button key={title} className="mini" aria-pressed={selected.includes(title)} onClick={() => toggle(title)}><IconTile icon={icon} />{title}</button>)}</div>
        <section className="initiative"><h3><Sprout />Совместная инициатива</h3>
          <div className="initiative-grid">
            <div><h4>Цель</h4><p>Увеличить использование AI-практик в продуктовых командах</p></div>
            <div><h4>Направления работы</h4><ul><li>Обмен практиками</li><li>Поддержка команд</li><li>Готовые инструменты и материалы</li></ul></div>
            <div><h4>Ближайшие шаги</h4><Checks items={['Сформировать рабочую группу', 'Согласовать план', 'Запустить пилот']} /></div>
            <div><h4>Кого вовлечь</h4><div className="tags">{['Продуктовые команды', 'Эксперты по AI', 'Коммуникации', 'Аналитика'].map(item => <span className="chip" key={item}>{item}</span>)}</div></div>
          </div>
        </section>
      </section>
      <aside className="panel side-card"><Artwork icon={UsersRound} /><h2>Что даст командный режим</h2><Checks items={['Общий контекст', 'Совместные инициативы', 'Меньше потерь между идеями и действиями', 'Быстрее внедрение изменений']} /></aside>
    </div>
    <div className="actions">
      <Action onClick={() => save('Пространства', initiative)}>Создать пространство</Action>
      <Action secondary icon={Send} onClick={() => share(initiative)}>Отправить коллегам</Action><Action onClick={finish}>Завершить путь</Action>
    </div>
  </>;
}

export function StepNav({ current, complete, navigate }: {
  current: number; complete: number[]; navigate: (route: string) => void;
}) {
  return <nav className="panel step-nav" aria-label="Этапы стратегии">
    {steps.map(({ route, title, detail }, index) => <button className={current === index ? 'step active' : 'step'} key={route} onClick={() => navigate(route)} aria-current={current === index ? 'step' : undefined}>
      <span className="step-number">0{index + 1}</span><span className="step-copy"><strong>{title}</strong><small>{detail}</small></span>
      {current !== index && complete.includes(index) && <span className="step-done" aria-label="Просмотрено"><Check /></span>}
    </button>)}
  </nav>;
}
export function Final({ role, focus, planReady, prism, plan, context, reflect }: {
  role: string; focus: string; planReady: boolean;
  reflect?: ReflectData | null;
  prism: () => void; plan: () => void; context: () => void;
}) {
  return <>
    <Heading badge="Путь пройден" accent="Стратегия начинается" end="с тебя" description="Ты прошёл пять шагов: понял смыслы, определил роль, выбрал изменение, собрал план и подключил команду." />
    <section className="panel final-panel">
      <h2>Смотри как классно</h2>
      <p>Вот ты, вот твоя роль. В цикле Стратегии 2029 ты уже сейчас можешь вносить вклад — и делать это регулярно.</p>
      <div className="two-columns final-grid">
        <div><h4>Твоя роль</h4><p>{role.trim() ? role.trim().slice(0, 260) + (role.trim().length > 260 ? '…' : '') : 'Роль не заполнена — вернись на шаг 2.'}</p></div>
        <div><h4>С чего начинаешь</h4><p>{focus || 'Направление не выбрано — вернись на шаг 3.'}</p></div>
      </div>
      {reflect && reflect.opportunities.length > 0 && <div className="final-contrib">
        <h4>Где твой вклад заметнее</h4>
        <ul>{reflect.opportunities.map(item => <li key={item.title}><strong>{item.title}</strong>{item.text ? ' — ' + item.text : ''}</li>)}</ul>
        {reflect.risks.length > 0 && <p className="final-risk">Главный риск: <strong>{reflect.risks[0].title}</strong>{reflect.risks[0].text ? ' — ' + reflect.risks[0].text : ''}</p>}
      </div>}
      <p className="final-plan">{planReady ? 'План на 30, 60 и 90 дней собран — открой его на шаге 4.' : 'План ещё не сформирован.'}</p>
      <p className="final-lead">Хочешь больше, глубже, дальше — используй поток и AI Стратега в ежедневных задачах. Вместе мы сделаем Сбер лучше.</p>
    </section>
    <div className="actions">
      <Action icon={Sparkles} onClick={prism}>Работать в призме</Action>
      <Action secondary onClick={plan}>Вернуться к плану</Action>
      <Action secondary onClick={context}>Моя роль в стратегии</Action>
    </div>
  </>;
}