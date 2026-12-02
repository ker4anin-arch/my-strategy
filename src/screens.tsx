import { ArrowRight, CalendarDays, Check, CircleAlert, CircleCheck, CodeXml, FileText, Flag, Layers, List, Megaphone, Send, Sparkles, Sprout, Target, TrendingUp, Triangle, UserRound, UsersRound, Zap } from 'lucide-react';
import { changes, example, milestones, opportunities, recommendations, risks, steps, strategy } from './content';
import { Strategist } from './Strategist';
import { Action, Artwork, Checks, Heading, IconTile, InfoRows } from './ui';

export function Home({ start, navigate }: { start: () => void; navigate: (route: string) => void }) {
  return <main className="home">
    <section className="hero">
      <div className="hero-text">
        <h1 tabIndex={-1} className="gradient-text">Моя стратегия</h1>
        <p>Помогает понять Стратегию Сбера 2029, найти свой вклад и превратить её в конкретные действия.</p>
        <Action onClick={start}>Начать путь</Action>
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
    <div className="strategy-grid">{strategy.map(({ icon, title, text }) => <article className="panel strategy-card" key={title}>
      <IconTile icon={icon} /><div><h2>{title}</h2><p>{text}</p></div>
    </article>)}</div>
    <section className="panel implications"><h2>Что это значит для моей роли</h2>
      <Checks items={['Смотреть на задачи через ценность для человека', 'Искать, где AI может усиливать работу', 'Думать не только о своей функции, но и о связях с другими командами']} />
    </section>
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

export function Reflect({ prism, next, personalized }: { prism: () => void; next: () => void; personalized: boolean }) {
  return <>
    <Heading badge="Шаг 3 из 5" accent="Переосмысли" end="свою деятельность" description="AI Стратег сопоставляет твою роль со Стратегией и показывает возможности и стоперы." />
    <div className="strategy-grid">
      <InfoRows heading="Где усилить вклад" items={personalized ? opportunities : generalOpportunities} />
      <InfoRows heading="Стоперы и риски" items={personalized ? risks : [
        { ...risks[0], title: 'Нет критерия успеха', text: 'Без исходной метрики сложно сравнить результаты до и после изменений.' },
        risks[1],
        { ...risks[2], title: 'Разные приоритеты команд' },
      ]} />
    </div>
    <section className="panel changes"><h2>Что изменить в работе</h2>
      <div className="three-columns">{(personalized ? changes : [
        { ...changes[0], items: ['Определить критерий успеха.', 'Проверить AI на одной повторяющейся задаче.'] },
        { ...changes[1], items: ['Собирать обратную связь.', 'Обсуждать приоритеты со смежными командами.'] },
        { ...changes[2], items: ['Сократить ручное дублирование.', 'Убрать отчёты без понятной цели.'] },
      ]).map(({ icon: Icon, title, items }) => <article className="mini" key={title}><h3><Icon />{title}</h3><Checks items={items} /></article>)}</div>
    </section>
    <div className="actions"><Action onClick={next}>Сформировать план</Action><Action secondary icon={Sparkles} onClick={prism}>Стратегическая призма</Action></div>
  </>;
}

const sources = [
  { icon: List, title: 'Задачи', count: '12 активных', examples: ['Подготовить квартальный цикл мероприятий', 'Описать метрики сообщества', 'Собрать обратную связь от команд'] },
  { icon: FileText, title: 'Заметки', count: '8 материалов', examples: ['Идеи для сообщества', 'Примеры AI-практик', 'Вопросы для интервью'] },
  { icon: CalendarDays, title: 'Автопротоколы', count: '5 встреч', examples: ['Синхронизация с продуктом', 'Итоги встречи с комьюнити', 'Обсуждение пилота'] },
  { icon: Zap, title: 'Поток', count: '3 инициативы', examples: ['База практик', 'Цикл встреч с командами', 'Пилот совместной инициативы'] },
];
const analyses = [
  { icon: CircleCheck, title: 'На что уже работает', text: 'Регулярные встречи помогают командам обмениваться опытом, а заметки сохраняют выводы.' },
  { icon: CircleAlert, title: 'Что упущено', text: 'У части мероприятий пока нет измеримой цели, а выводы встреч не всегда становятся задачами.' },
  { icon: TrendingUp, title: 'Что можно усилить', text: 'Добавь целевую метрику к циклу мероприятий и свяжи выводы встреч с рабочими задачами.' },
];

export function Prism({ prompt, update, role, show, save, saveAnswer }: {
  prompt: string; update: (value: string) => void; role: string; saveAnswer: (lines: string[]) => void;
  show: (title: string, lines: string[]) => void; save: (kind: string, lines: string[]) => void;
}) {
  return <>
    <div className="prism-intro">
      <Heading badge={<><Sparkles /> AI Стратег</>} accent="Стратегическая призма" description="Посмотри на свои задачи, заметки и автопротоколы через призму стратегии — и получи рекомендации от AI Стратега." />
      <Artwork icon={Triangle} />
    </div>
    <div className="three-columns prism-grid">
      <section className="panel"><h2>Подключённый контекст</h2>
        {sources.map(({ icon, title, count, examples }) => <button className="data-row mini" key={title} onClick={() => show(title + ' · пример данных', examples)}>
          <IconTile icon={icon} /><strong>{title}</strong><small>{count}</small><span aria-hidden="true">›</span>
        </button>)}
        <div className="harness"><h3>Личный harness</h3><div>
          <button className="chip" onClick={() => show('Роль', [role || 'Контекст роли ещё не заполнен.'])}><UserRound />Роль</button>
          <button className="chip" onClick={() => show('Команда · пример', ['Внутренние коммуникации', 'Комьюнити и DevRel'])}><UsersRound />Команда</button>
          <button className="chip" onClick={() => show('Приоритеты · пример', ['Обмен практиками', 'Связь инициатив с задачами команд'])}><Target />Приоритеты</button>
        </div></div>
      </section>
      <section className="panel"><h2><label htmlFor="strategist-prompt">Запрос в AI Стратег</label></h2>
        <div className="prompt-box">
          <textarea id="strategist-prompt" value={prompt} onChange={event => update(event.target.value)} maxLength={2000} />
          <small>{prompt.length.toLocaleString('ru-RU')} / 2 000</small>
        </div>
        <Strategist role={role} prompt={prompt} save={saveAnswer} />
        {analyses.map(({ icon, title, text }) => <details className="mini disclosure" key={title}>
          <summary><IconTile icon={icon} />{title}<span aria-hidden="true">›</span></summary><p>{text}</p>
        </details>)}
      </section>
      <section className="panel"><h2>Рекомендации AI Стратега</h2>
        {recommendations.map(({ icon, title, priority, text }) => <button className="data-row mini recommendation" key={title} onClick={() => show(title, [text])}>
          <IconTile icon={icon} /><span>{title}</span>{priority ? <small className={'priority ' + (priority === 'Высокий' ? 'high' : '')}>{priority} приоритет</small> : <span aria-hidden="true">›</span>}
        </button>)}
      </section>
    </div>
    <div className="actions">
      <Action icon={CircleCheck} onClick={() => save('Задачи', recommendations.map(item => item.title))}>Создать задачи</Action>
      <Action secondary icon={FileText} onClick={() => save('Заметки', [prompt, ...recommendations.map(item => item.title)].filter(Boolean))}>Сохранить в Заметки</Action>
      <Action secondary icon={Zap} onClick={() => save('Поток', recommendations.map(item => item.title))}>Открыть в Потоке</Action>
    </div>
  </>;
}

export function Plan({ save, show, personalized, next }: {
  save: (kind: string, lines: string[]) => void;
  show: (title: string, lines: string[]) => void; personalized: boolean; next: () => void;
}) {
  const plan = personalized ? milestones : [
    { days: 30, items: [['Выбрать рабочую задачу и метрику успеха', 'Заметки'], ['Зафиксировать исходный результат', 'Задачи']] },
    { days: 60, items: [['Провести пилот на одной задаче', 'Поток'], ['Обсудить результаты со смежной командой', 'Задачи']] },
    { days: 90, items: [['Собрать план масштабирования', 'Пространства'], ['Поделиться итогами пилота', 'Поток']] },
  ];
  const entries = plan.flatMap(({ days, items }) => items.map(([name]) => days + ' дней · ' + name));
  return <>
    <Heading badge="Шаг 4 из 5" accent="План действий" end="на 90 дней" description="Сформируй реалистичный план изменений, который поможет продвинуть стратегию в твоей зоне ответственности." />
    <div className="split">
      <section className="panel plan"><h2>Мой план</h2>
        <div className="three-columns">{plan.map(({ days, items }, index) => {
          const Icon = [Zap, Target, Flag][index];
          return <div key={days}><h3><Icon />{days} дней</h3>{items.map(([name, destination]) => <button type="button" className="mini plan-task" key={name} onClick={() => show(name, ['Срок: ' + days + ' дней', 'Раздел: ' + destination])}>
            <strong>{name}</strong><span className="chip"><IconTile icon={destination === 'Поток' ? Sparkles : destination === 'Пространства' ? UsersRound : List} />{destination}</span>
          </button>)}</div>;
        })}</div>
      </section>
      <aside className="panel side-card"><Artwork /><h2>Ожидаемый эффект</h2><Checks items={personalized ? ['Более прикладные коммуникации', 'Больше AI-native практик', 'Лучшая связка идей и действий', 'Рост вовлечённости команд'] : ['Понятный критерий успеха', 'Проверенный рабочий подход', 'План внедрения с коллегами']} /></aside>
    </div>
    <div className="actions">
      <Action onClick={() => save('Задачи', entries)}>Закрепить в Задачах</Action>
      <Action secondary icon={Sparkles} onClick={() => save('Поток', entries)}>Сохранить в Поток</Action>
      <Action secondary onClick={next}>Перейти к шагу 5</Action>
    </div>
  </>;
}

const teamRoles = [
  { icon: UsersRound, title: 'Комьюнити' }, { icon: CodeXml, title: 'DevRel' },
  { icon: Megaphone, title: 'Внутренние коммуникации' }, { icon: UserRound, title: 'HRBP' }, { icon: Layers, title: 'Продукт' },
];

export function Team({ selected, toggle, save, share }: {
  selected: string[]; toggle: (title: string) => void; save: (kind: string, lines: string[]) => void;
  share: (lines: string[]) => void;
}) {
  const initiative = [
    'Цель: увеличить использование AI-практик в продуктовых командах',
    'Направления: обмен практиками, поддержка команд, готовые инструменты и материалы',
    'Ближайшие шаги: сформировать рабочую группу, согласовать план, запустить пилот',
    'Участники: ' + (selected.join(', ') || 'пока не выбраны'),
  ];
  return <>
    <Heading badge="Шаг 5 из 5" accent="Объединяй и реализуй" end="вместе" description="Собери коллег вокруг общей инициативы, чтобы вместе превратить идеи в результат." />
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
      <Action secondary icon={Send} onClick={() => share(initiative)}>Отправить коллегам</Action>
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
