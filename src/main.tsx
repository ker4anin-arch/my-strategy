import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Check, Copy, Sparkles, X } from 'lucide-react';
import { defaultPrompt, example, steps } from './content';
import { Context, Final, Home, Prism, Reflect, Team, Understand, type ReflectData } from './screens';
import { Stepper } from './Shell';
import { Chat, type ChatMessage } from './Chat';
import { WorkspaceGate, workspaceRequest, type Account, type SavedArtifact } from './Workspace';
import { Plan } from './Plan';
import type { PlanStep } from './planFromContext';
import { Landing } from './Landing';
import './style.css';
import './layout.css';
import './plan-cards.css';

type Artifact = { kind: string; lines: string[] };
type Progress = { role: string; prompt: string; visited: number[]; team: string[]; artifacts: Artifact[]; focus: string };
const emptyPlan: PlanStep[] = [];
type Detail = { title: string; lines: string[]; message?: string; copy?: boolean };

const storageKey = 'my-strategy.v1';
const initial: Progress = { role: example, prompt: defaultPrompt, visited: [], team: [], artifacts: [], focus: '' };
const officialStrategy = 'https://www.sberbank.com/ru/investor-relations/corporate-governance/investor-day/strategy';

function readProgress(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Partial<Progress> | null;
    return { ...initial, ...saved };
  } catch {
    return initial;
  }
}

function getRoute() {
  const hash = window.location.hash.slice(1);
  return hash === 'prism' || hash === 'start' || hash === 'final' || steps.some(step => step.route === hash) ? hash : '';
}

const landingKey = 'my-strategy.landing.v1';

function firstRoute() {
  const route = getRoute();
  if (route) return route;
  try {
    return window.localStorage.getItem(landingKey) ? '' : 'start';
  } catch {
    return 'start';
  }
}

function DetailDialog({ detail, close }: { detail: Detail | null; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copyStatus, setCopyStatus] = useState('');
  useEffect(() => {
    const dialog = ref.current;
    if (detail && !dialog?.open) dialog?.showModal();
    if (!detail && dialog?.open) dialog.close();
  }, [detail]);

  return <dialog ref={ref}
    onClick={event => { if (event.target === event.currentTarget) ref.current?.close(); }}
    onClose={() => { setCopyStatus(''); close(); }} aria-labelledby="dialog-title">
    {detail && <>
      <button className="dialog-close" aria-label="Закрыть" onClick={() => ref.current?.close()}><X /></button>
      <h2 id="dialog-title">{detail.title}</h2>
      {detail.message && <p>{detail.message}</p>}
      <ul>{detail.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
      {detail.copy && <button className="action" onClick={async () => {
        try {
          await navigator.clipboard.writeText(detail.lines.join('\n'));
          setCopyStatus('Скопировано');
        } catch {
          setCopyStatus('Выдели текст выше и скопируй вручную.');
        }
      }}><Copy /> Скопировать текст</button>}
      <p role="status">{copyStatus}</p>
    </>}
  </dialog>;
}

function App({ user }: { user: Account | null }) {
  const [route, setRoute] = useState(firstRoute);
  const [progress, setProgress] = useState(() => user ? { ...initial, role: '' } : readProgress());
  const [contextReady, setContextReady] = useState(!user);
  const [error, setError] = useState('');
  const [savingContext, setSavingContext] = useState(false);
  const [savingArtifact, setSavingArtifact] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [plan, setPlan] = useState<PlanStep[]>(emptyPlan);
  const [planGenerated, setPlanGenerated] = useState(false);
  const [reflect, setReflect] = useState<ReflectData | null>(null);
  const [reflectFor, setReflectFor] = useState('');
  const [planFor, setPlanFor] = useState('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const current = route === 'prism' ? 2 : steps.findIndex(step => step.route === route);
  const communityRole = /комьюнити|devrel|сообществ|коммуникац/i.test(progress.role);

  useEffect(() => {
    function onRouteChange() {
      setRoute(getRoute());
      window.scrollTo(0, 0);
    }
    function syncProgress(event: StorageEvent) {
      if (event.key === storageKey) setProgress(readProgress());
    }
    window.addEventListener('hashchange', onRouteChange);
    if (!user) window.addEventListener('storage', syncProgress);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('storage', syncProgress);
    };
  }, [user]);

  useEffect(() => {
    if (current < 0) return;
    setProgress(previous => previous.visited.includes(current) ? previous : { ...previous, visited: [...previous.visited, current] });
  }, [current]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    workspaceRequest<{ context: string }>('context')
      .then(result => {
        if (!active) return;
        setProgress(previous => ({ ...previous, role: result.context }));
        setContextReady(true);
      })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
      setStorageAvailable(true);
    } catch {
      setStorageAvailable(false);
    }
  }, [progress, user]);

  function navigate(next: string) {
    if (next !== route) window.location.hash = next;
  }

  function show(title: string, lines: string[]) {
    setDetail({ title, lines });
  }

  async function save(kind: string, lines: string[], source: SavedArtifact['source'] = 'example') {
    if (user) {
      if (savingArtifact) return;
      setSavingArtifact(true);
      setError('');
      try {
        const { artifact } = await workspaceRequest<{ artifact: SavedArtifact }>('artifacts', 'POST', { kind, lines, source });
        setDetail({
          title: kind,
          lines: artifact.lines,
          message: source === 'example'
            ? 'Пример сохранён в «Моих черновиках».'
            : 'Черновик сохранён в «Моих черновиках».',
        });
      } catch (failure) {
        setError((failure as Error).message);
      } finally {
        setSavingArtifact(false);
      }
      return;
    }
    setProgress(previous => {
      const match = previous.artifacts.find(artifact => artifact.kind === kind && JSON.stringify(artifact.lines) === JSON.stringify(lines));
      return match ? previous : { ...previous, artifacts: [...previous.artifacts, { kind, lines }] };
    });
    setDetail({ title: kind, lines, message: storageAvailable ? 'Сохранено в этом браузере. Это демонстрационная версия.' : 'Данные доступны в текущем сеансе. Хранилище браузера недоступно.' });
  }

  async function saveContext(next?: string) {
    if (!user) {
      if (next) navigate(next);
      return;
    }
    if (savingContext || !contextReady) return;
    setSavingContext(true);
    setError('');
    try {
      await workspaceRequest('context', 'PUT', { context: progress.role });
      if (next) navigate(next);
      else setDetail({ title: 'Контекст сохранён', lines: ['Ты можешь дополнить или скорректировать его в любой момент на этом шаге.'] });
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSavingContext(false);
    }
  }

  function share(lines: string[]) {
    setDetail({
      title: 'Отправить коллегам',
      message: 'Скопируй текст и отправь коллегам в удобном канале.',
      lines: [
        'Привет! Появилась идея, как совместить решение нашей задачи и внести вклад в реализацию стратегии Сбера.',
        '',
        'Вот описание:',
        ...lines,
        '',
        'Присоединяйся к нашему Пространству — там я поделюсь всей информацией.',
      ],
      copy: true,
    });
  }

  // MagicCard: окантовка подсвечивается там, где курсор (как в magicui).
  useEffect(() => {
    const card = (target: EventTarget | null) => {
      const el = target instanceof Element ? target.closest('.panel, .plan-col, .mini') : null;
      return el instanceof HTMLElement ? el : null;
    };
    const move = (event: PointerEvent) => {
      const el = card(event.target);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", event.clientX - rect.left + "px");
      el.style.setProperty("--my", event.clientY - rect.top + "px");
    };
    const leave = (event: PointerEvent) => {
      const el = card(event.target);
      if (el) { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); }
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", leave, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", leave);
    };
  }, []);

  return <>
    <div className="background" aria-hidden="true"><i /><i /><i /></div>
    <header className="site-header">
      <a className="brand" href="#" aria-label="Сбер, Моя стратегия — главная"><span className="sber"><span className="sber-mark"><Check /></span>СБЕР</span><strong>Моя стратегия</strong></a>
      <nav className="header-actions" aria-label="Помощник и источник стратегии">
        <a className="strategy-link" href={officialStrategy} target="_blank" rel="noreferrer" aria-label="Официальная Стратегия 2029"><span>Стратегия 2029</span><ArrowRight aria-hidden="true" /></a>
        {route && !chatOpen && <button type="button" className="chat-launcher" onClick={() => setChatOpen(true)}><Sparkles aria-hidden="true" />AI Стратег</button>}
      </nav>

    </header>
    {error && <p className="account-error" role="alert">{error}</p>}
    {savingArtifact && <p className="account-error" role="status">Сохраняем черновик…</p>}
    {!route ? <Home start={() => navigate('understand')} navigate={navigate} /> :
      <main className={'workspace ' + route + '-stage'}>
        <Stepper current={route} complete={progress.visited} navigate={navigate} />
        <div className="stage" key={route}><div className="stage-body">
          {route === 'understand' && <Understand next={() => navigate('context')} />}
          {route === 'context' && <Context value={progress.role} update={role => { if (progress.role !== role) { setReflect(null); setReflectFor(''); } setProgress(previous => previous.role === role ? previous : { ...previous, role, focus: '' }); }} next={() => void saveContext('reflect')} save={user ? () => void saveContext() : undefined} disabled={!contextReady || savingContext} />}
          {route === 'reflect' && <Reflect signedIn={Boolean(user)} role={progress.role} data={reflect} setData={setReflect} cacheKey={reflectFor} setCacheKey={setReflectFor} prism={() => navigate('prism')} next={focus => { setProgress(previous => ({ ...previous, focus })); navigate('plan'); }} />}
          {route === 'prism' && <Prism signedIn={Boolean(user)} openPlan={() => navigate('plan')} focus={progress.focus} prompt={progress.prompt} update={prompt => setProgress(previous => ({ ...previous, prompt }))} role={progress.role} show={show} save={save} saveAnswer={lines => void save('Заметки', lines, 'generated')} editContext={() => navigate('context')} />}
          {route === 'plan' && <Plan signedIn={Boolean(user)} role={progress.role} focus={progress.focus} steps={plan} setSteps={setPlan} planFor={planFor} setPlanFor={setPlanFor} generated={planGenerated} setGenerated={setPlanGenerated} discuss={text => { setProgress(previous => ({ ...previous, prompt: text.slice(0, 2000) })); setChatOpen(true); }} save={save} show={show} upload={() => navigate('prism')} next={() => navigate('team')} />}
          {route === 'final' && <Final role={progress.role} focus={progress.focus} planReady={plan.length > 0} reflect={reflect}
            prism={() => navigate('prism')} plan={() => navigate('plan')} context={() => navigate('context')} />}          {route === 'team' && <Team plan={plan} selected={progress.team} toggle={title => setProgress(previous => ({
            ...previous,
            team: previous.team.includes(title) ? previous.team.filter(item => item !== title) : [...previous.team, title],
          }))} save={save} share={share} finish={() => navigate('final')} />}
        </div>
        </div>
      </main>}
    <DetailDialog detail={detail} close={() => setDetail(null)} />
    {chatOpen && <>
      <Chat role={progress.role} focus={progress.focus} messages={chat} setMessages={setChat} initial={progress.prompt} onClose={() => setChatOpen(false)} />
    </>}
  </>;
}

function Root() {
  const [route, setRoute] = useState(() => firstRoute());
  useEffect(() => {
    const sync = () => setRoute(getRoute());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  if (route === 'start') {
    return <Landing onFinish={() => {
      try {
        window.localStorage.setItem(landingKey, 'done');
      } catch { }
      window.location.hash = '';
      setRoute('');
    }} />;
  }
  return <WorkspaceGate>{user => <App user={user} />}</WorkspaceGate>;
}

createRoot(document.getElementById('root')!).render(<Root />);
