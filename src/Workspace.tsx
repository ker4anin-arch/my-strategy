import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Action } from './ui';

export type Account = { id: string; email: string; role: 'admin' | 'member' };
const artifactSources = { example: 'Пример', generated: 'Ответ AI', context: 'По файлам' };

type Member = Pick<Account, 'id' | 'email'>;
type ArtifactSummary = { id: string; kind: string; source: 'example' | 'generated' | 'context'; created_at: string };
export type SavedArtifact = ArtifactSummary & { lines: string[] };

export async function workspaceRequest<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch('/api/workspace/' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json', 'X-Strategy-Client': 'workspace' } : undefined,
    body: body && JSON.stringify(body),
    cache: 'no-store',
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Не удалось выполнить операцию.');
  return result as T;
}

function AccountForm({ login }: { login: (account: Account) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      const result = await workspaceRequest<{ user: Account }>('login', 'POST', {
        email: fields.get('email'), password: fields.get('password'),
      });
      login(result.user);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  }

  return <main className="panel account-panel account-login">
    <h1>Вход в «Мою стратегию»</h1>
    <p>Почту и пароль выдаёт администратор пилота.</p>
    <form onSubmit={submit}>
      <label>Электронная почта<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
      <label>Пароль<input name="password" type="password" autoComplete="current-password" required maxLength={200} /></label>
      {pending ? <p role="status">Входим…</p> : <Action type="submit">Войти</Action>}
    </form>
    {error && <p role="alert">{error}</p>}
    <Action secondary onClick={() => { window.location.hash = 'start'; }}>Вернуться на главную</Action>
  </main>;
}

export function WorkspaceGate({ children }: { children: (user: Account | null) => ReactNode }) {
  const [session, setSession] = useState<{ enabled: boolean; user: Account | null }>();
  const [error, setError] = useState('');
  const [panel, setPanel] = useState<'admin' | 'artifacts' | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Панель черновиков и админки живёт в состоянии, а не в маршруте: без этой
  // синхронизации браузерный «назад» менял URL, но экран оставался прежним.
  useEffect(() => {
    const reset = () => setPanel(null);
    window.addEventListener('hashchange', reset);
    return () => window.removeEventListener('hashchange', reset);
  }, []);

  useEffect(() => {
    let active = true;
    workspaceRequest<{ enabled: boolean; user: Account | null }>('session')
      .then(result => { if (active) setSession(result); })
      .catch(() => { if (active) setError('Не удалось проверить сессию. Проверь подключение.'); });
    return () => { active = false; };
  }, [attempt]);

  async function logout() {
    try {
      await workspaceRequest('logout', 'POST', {});
      setPanel(null);
      setError('');
      setSession({ enabled: true, user: null });
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  if (!session) return <div className="account-screen"><main className="panel account-panel">
    {error ? <><p role="alert">{error}</p><Action onClick={() => { setError(''); setAttempt(value => value + 1); }}>Повторить</Action></>
      : <p role="status">Проверяем сессию…</p>}
  </main></div>;
  if (session.enabled && !session.user) return <div className="account-screen"><AccountForm login={user => setSession({ enabled: true, user })} /></div>;
  return <>
    {session.user && <div className="account-bar">
      <span>{session.user.email}</span>
      <button onClick={() => setPanel(panel === 'artifacts' ? null : 'artifacts')} aria-expanded={panel === 'artifacts'}>Мои черновики</button>
      {session.user.role === 'admin' && <button onClick={() => setPanel(panel === 'admin' ? null : 'admin')} aria-expanded={panel === 'admin'}>Выдать аккаунт</button>}
      <button onClick={() => void logout()}>Выйти</button>
    </div>}
    {error && <p role="alert" className="account-error">{error}</p>}
    {panel === 'admin' && <AccountAdmin onClose={() => setPanel(null)} />}
    {panel === 'artifacts' && <ArtifactLibrary onClose={() => setPanel(null)} />}
    <div className="app-body" hidden={panel !== null} key={session.user?.id ?? 'demo'}>{children(session.user)}</div>
  </>;
}

function AccountAdmin({ onClose }: { onClose: () => void }) {
  const [accounts, setAccounts] = useState<Member[]>([]);
  const [issued, setIssued] = useState<{ account: Member; password: string }>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    workspaceRequest<{ accounts: Member[] }>('admin/accounts')
      .then(result => setAccounts(current => {
        const ids = new Set(current.map(account => account.id));
        return [...current, ...result.accounts.filter(account => !ids.has(account.id))];
      }))
      .catch(failure => setError(failure.message));
  }, []);

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = new FormData(form).get('email');
    setIssued(undefined);
    setError('');
    setPending(true);
    try {
      const result = await workspaceRequest<{ account: Member; password: string }>('admin/accounts', 'POST', { email });
      setIssued(result);
      setAccounts(previous => previous.some(account => account.id === result.account.id) ? previous : [...previous, result.account]);
      form.reset();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  }

  return <main className="panel account-panel">
    <h1>Выдача аккаунтов</h1>
    <form onSubmit={issue}>
      <label>Электронная почта сотрудника<input name="email" type="email" required maxLength={254} /></label>
      {pending ? <p role="status">Создаём аккаунт…</p> : <Action type="submit">Создать аккаунт</Action>}
    </form>
    {error && <p role="alert">{error}</p>}
    {issued && <section className="mini account-issued" aria-live="polite">
      <h2>Аккаунт создан</h2><p>{issued.account.email}</p>
      <p>Скопируй пароль сейчас. После закрытия этой страницы он больше не отображается.</p>
      <input aria-label="Выданный пароль" value={issued.password} readOnly onFocus={event => event.currentTarget.select()} />
    </section>}
    <h2>Выданные аккаунты</h2>
    {accounts.length ? <ul>{accounts.map(account => <li key={account.id}>{account.email}</li>)}</ul> : <p>Пока нет выданных аккаунтов.</p>}
  </main>;
}

function ArtifactLibrary({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<ArtifactSummary[]>();
  const [opened, setOpened] = useState<SavedArtifact>();
  const [error, setError] = useState('');
  const [loadingId, setLoadingId] = useState('');

  useEffect(() => {
    workspaceRequest<{ artifacts: ArtifactSummary[] }>('artifacts')
      .then(result => setList(result.artifacts))
      .catch(failure => setError(failure.message));
  }, []);

  async function open(id: string) {
    setLoadingId(id);
    setError('');
    setOpened(undefined);
    try {
      const result = await workspaceRequest<{ artifact: SavedArtifact }>('artifacts/' + id);
      setOpened(result.artifact);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setLoadingId('');
    }
  }

  return <main className="panel account-panel account-library">
    <h1>Мои черновики</h1>
    {error && <p role="alert">{error}</p>}
    {!list && !error && <p role="status">Загружаем черновики…</p>}
    {list?.length === 0 && <p>Сохранённые результаты появятся здесь.</p>}
    {list && list.length > 0 && <ul className="artifact-list">{list.map(item => <li key={item.id}>
      <button type="button" disabled={Boolean(loadingId)} onClick={() => void open(item.id)}>
        {item.kind} · {artifactSources[item.source]} · {new Date(item.created_at).toLocaleString('ru-RU')}
      </button>
    </li>)}</ul>}
    {loadingId && <p role="status">Открываем черновик…</p>}
    {opened && <section className="mini account-issued">
      <h2>{opened.kind}</h2><ul>{opened.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </section>}
  </main>;
}
