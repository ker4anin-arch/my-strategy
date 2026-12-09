import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FileSpreadsheet, FileText, Trash2, Upload } from 'lucide-react';
import { maxFiles, readContextFile, type ContextDocument } from './contextFiles';
import { workspaceRequest } from './Workspace';
import { IconTile } from './ui';

const storageKey = 'my-strategy.context-documents.v1';

function localDocuments(): ContextDocument[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export async function getContextDocuments(signedIn: boolean) {
  return signedIn ? (await workspaceRequest<{ documents: ContextDocument[] }>('context-documents')).documents : localDocuments();
}

export function ContextUploads({ signedIn, onPlan }: { signedIn: boolean; onPlan: () => void }) {
  const [documents, setDocuments] = useState<ContextDocument[]>(() => signedIn ? [] : localDocuments());
  const [loading, setLoading] = useState(signedIn);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    getContextDocuments(signedIn)
      .then(result => { if (active) setDocuments(result); })
      .catch(failure => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [signedIn]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy || documents.length >= maxFiles) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const parsed = await readContextFile(file);
      if (signedIn) {
        const { document } = await workspaceRequest<{ document: ContextDocument }>('context-documents', 'POST', parsed);
        setDocuments(previous => [document, ...previous.filter(item => item.id !== document.id)]);
      } else {
        const existing = localDocuments();
        if (existing.length >= maxFiles) throw new Error('Можно хранить до 6 файлов. Удали один, чтобы добавить новый.');
        const next = [{ ...parsed, id: crypto.randomUUID() }, ...existing];
        localStorage.setItem(storageKey, JSON.stringify(next));
        setDocuments(next);
      }
      setMessage('Файл «' + parsed.name + '» сохранён.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось сохранить файл. Попробуй ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(document: ContextDocument) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (signedIn) await workspaceRequest('context-documents/' + document.id, 'DELETE', {});
      else localStorage.setItem(storageKey, JSON.stringify(localDocuments().filter(item => item.id !== document.id)));
      setDocuments(previous => previous.filter(item => item.id !== document.id));
      setMessage('Файл «' + document.name + '» удалён.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось удалить файл.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="context-uploads" aria-label="Файлы контекста">
    <input ref={input} hidden type="file" accept=".txt,.csv,.xlsx" aria-label="Загрузить файл контекста" onChange={event => void upload(event)} />
    <button className="mini data-row upload-context" type="button" disabled={busy || loading || documents.length >= maxFiles} onClick={() => input.current?.click()}>
      <IconTile icon={Upload} /><strong>Загрузить контекст</strong>
    </button>
    <p className="context-upload-hint">{documents.length >= maxFiles
      ? 'Можно хранить до 6 файлов. Удали один, чтобы добавить новый.'
      : 'TXT, CSV или XLSX · до 2 МБ и 8 000 символов на файл'}</p>
    {!signedIn && <p className="context-upload-hint">В деморежиме файлы сохраняются в этом браузере.</p>}
    {loading && <p role="status">Загружаем файлы контекста…</p>}
    {busy && <p role="status">Обрабатываем файл…</p>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {documents.map(document => <div className="context-document" key={document.id}>
      <details className="mini disclosure">
        <summary><IconTile icon={document.kind === 'table' ? FileSpreadsheet : FileText} /><span>
          <strong>{document.name}</strong><small>{document.summary}</small>
        </span></summary>
        <pre tabIndex={0}>{document.content}</pre>
      </details>
      <button className="chip remove-context" type="button" disabled={busy} aria-label={'Удалить ' + document.name} onClick={() => void remove(document)}>
        <Trash2 aria-hidden="true" />
      </button>
    </div>)}
    {documents.length > 0 && <button className="chip context-plan-link" type="button" onClick={onPlan}>Перейти к плану</button>}
  </section>;
}
