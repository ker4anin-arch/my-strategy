import { PGlite } from '@electric-sql/pglite';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const sessionCookie = 'strategy_session';
const sessionAge = 8 * 60 * 60;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const artifactKinds = new Set(['Задачи', 'Заметки', 'Поток', 'Пространства']);
const bad = (status, message) => Object.assign(new Error(message), { status });
const sha256 = value => createHash('sha256').update(value).digest('hex');
const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';

const schema = `
  CREATE TABLE IF NOT EXISTS accounts (
    id uuid PRIMARY KEY,
    email text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    role text NOT NULL CHECK (role IN ('admin', 'member'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS profiles (
    account_id uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    context text NOT NULL CHECK (char_length(context) <= 2000)
  );
  CREATE TABLE IF NOT EXISTS artifacts (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    kind text NOT NULL,
    lines jsonb NOT NULL,
    source text NOT NULL CHECK (source IN ('example', 'generated', 'context')),
    fingerprint text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (account_id, fingerprint)
  );
  DO $migration$
  BEGIN
    IF EXISTS (
      SELECT 1 FROM pg_constraint WHERE conrelid = 'artifacts'::regclass
      AND conname = 'artifacts_source_check' AND pg_get_constraintdef(oid) NOT LIKE '%context%'
    ) THEN
      ALTER TABLE artifacts DROP CONSTRAINT artifacts_source_check;
      ALTER TABLE artifacts ADD CONSTRAINT artifacts_source_check CHECK (source IN ('example', 'generated', 'context'));
    END IF;
  END
  $migration$;
  CREATE INDEX IF NOT EXISTS artifacts_owner_created ON artifacts(account_id, created_at DESC, id DESC);
  CREATE TABLE IF NOT EXISTS context_documents (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 255),
    kind text NOT NULL CHECK (kind IN ('text', 'table')),
    content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 8000),
    summary text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 160),
    fingerprint text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (account_id, fingerprint)
  );
  CREATE INDEX IF NOT EXISTS context_documents_owner_created ON context_documents(account_id, created_at DESC, id DESC);
`;

async function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  const hash = await derive(password, salt, 64);
  return salt + ':' + hash.toString('hex');
}

async function json(req) {
  if (req.headers['x-strategy-client'] !== 'workspace' || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw bad(415, 'Ожидается запрос из рабочего пространства.');
  }
  if (req.headers['sec-fetch-site'] === 'cross-site') throw bad(403, 'Запрос с другого сайта отклонён.');
  const chunks = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > 96_000) {
      req.resume();
      throw bad(413, 'Превышен размер запроса.');
    }
    chunks.push(chunk);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error();
    return result;
  } catch {
    throw bad(400, 'Не удалось прочитать данные.');
  }
}

function sessionToken(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)strategy_session=([a-f0-9]{64})(?:;|$)/)?.[1];
}

function setCookie(req, res, token, age) {
  const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `${sessionCookie}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`);
}

export function createWorkspace({ location, adminEmail, adminPassword }) {
  let connection;
  const attempts = new Map();

  async function database() {
    connection ??= (async () => {
      const db = new PGlite(location);
      try {
        await db.exec(schema);
        const email = normalizeEmail(adminEmail);
        if (email || adminPassword) {
          if (!emailPattern.test(email) || typeof adminPassword !== 'string' || adminPassword.length < 16 || adminPassword.length > 200) {
            throw new Error('Invalid bootstrap administrator configuration.');
          }
          const existing = await db.query("SELECT id FROM accounts WHERE role = 'admin' LIMIT 1");
          if (!existing.rows.length) {
            await db.query("INSERT INTO accounts VALUES ($1, $2, $3, 'admin')", [randomUUID(), email, await passwordHash(adminPassword)]);
          }
        }
        return db;
      } catch (error) {
        await db.close();
        throw error;
      }
    })();
    return connection;
  }

  return async (req, res, next) => {
    const path = req.url?.split('?')[0];
    const strategist = path === '/api/strategist';
    if (!strategist && !path?.startsWith('/api/workspace/')) return next();
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    if (strategist && req.method !== 'POST') return next();
    if (!location) {
      if (path === '/api/workspace/session' && req.method === 'GET') return send(200, { enabled: false, user: null });
      return send(503, { error: 'Рабочее пространство требует настройки базы данных.' });
    }

    try {
      const db = await database();
      const token = sessionToken(req);
      const tokenHash = token && sha256(token);
      const session = tokenHash && (await db.query(
        'SELECT a.id, a.email, a.role FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = $1 AND s.expires_at > now()',
        [tokenHash],
      )).rows[0];

      if (path === '/api/workspace/session' && req.method === 'GET') {
        return send(200, { enabled: true, user: session || null });
      }

      if (path === '/api/workspace/login' && req.method === 'POST') {
        const { email: rawEmail, password } = await json(req);
        const email = normalizeEmail(rawEmail);
        if (email.length > 254 || !emailPattern.test(email) || typeof password !== 'string' || password.length > 200) {
          throw bad(400, 'Проверь почту и пароль.');
        }
        const now = Date.now();
        for (const [key, record] of attempts) if (now >= record.until) attempts.delete(key);
        const key = req.socket.remoteAddress + '|' + email;
        if (!attempts.has(key) && attempts.size >= 1000) throw bad(429, 'Слишком много попыток. Попробуй позже.');
        const record = attempts.get(key) ?? { count: 0, until: now + 5 * 60_000 };
        if (record.count >= 8) throw bad(429, 'Слишком много попыток. Попробуй через 5 минут.');
        record.count++;
        attempts.set(key, record);
        const account = (await db.query('SELECT id, email, role, password_hash FROM accounts WHERE email = $1', [email])).rows[0];
        const expected = account?.password_hash ?? '00000000000000000000000000000000:' + '0'.repeat(128);
        const actual = await passwordHash(password, expected.split(':')[0]);
        if (!account || !timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) throw bad(401, 'Почта или пароль не подошли.');
        attempts.delete(key);
        const freshToken = randomBytes(32).toString('hex');
        await db.transaction(async tx => {
          await tx.query('DELETE FROM sessions WHERE expires_at <= now() OR token_hash = $1', [tokenHash || '']);
          await tx.query('INSERT INTO sessions VALUES ($1, $2, $3)', [sha256(freshToken), account.id, new Date(now + sessionAge * 1000)]);
        });
        setCookie(req, res, freshToken, sessionAge);
        return send(200, { user: { id: account.id, email: account.email, role: account.role } });
      }

      if (!session) throw bad(401, 'Войди в рабочее пространство.');
      if (strategist) {
        if (req.headers['x-strategy-client'] !== 'workspace' || req.headers['sec-fetch-site'] === 'cross-site') {
          throw bad(403, 'Запрос с другого сайта отклонён.');
        }
        req.loadStrategyDocuments = async () => (await db.query(
          'SELECT name, kind, content FROM context_documents WHERE account_id = $1 ORDER BY created_at DESC, id DESC',
          [session.id],
        )).rows;
        return next();
      }

      if (path === '/api/workspace/logout' && req.method === 'POST') {
        await json(req);
        await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
        setCookie(req, res, '', 0);
        return send(200, {});
      }

      if (path === '/api/workspace/admin/accounts') {
        if (session.role !== 'admin') throw bad(403, 'Для выдачи аккаунтов нужен доступ администратора.');
        if (req.method === 'GET') {
          const result = await db.query("SELECT id, email FROM accounts WHERE role = 'member' ORDER BY email");
          return send(200, { accounts: result.rows });
        }
        if (req.method === 'POST') {
          const email = normalizeEmail((await json(req)).email);
          if (email.length > 254 || !emailPattern.test(email)) throw bad(400, 'Укажи рабочий адрес электронной почты.');
          const password = randomBytes(18).toString('base64url');
          const result = await db.query(
            "INSERT INTO accounts VALUES ($1, $2, $3, 'member') ON CONFLICT (email) DO NOTHING RETURNING id, email",
            [randomUUID(), email, await passwordHash(password)],
          );
          if (!result.rows.length) throw bad(409, 'Аккаунт с этой почтой уже есть.');
          return send(201, { account: result.rows[0], password });
        }
      }

      if (path === '/api/workspace/context') {
        if (req.method === 'GET') {
          const result = await db.query('SELECT context FROM profiles WHERE account_id = $1', [session.id]);
          return send(200, { context: result.rows[0]?.context ?? '' });
        }
        if (req.method === 'PUT') {
          const { context } = await json(req);
          if (typeof context !== 'string' || context.length > 2000) throw bad(400, 'Опиши контекст в пределах 2 000 символов.');
          await db.query(
            'INSERT INTO profiles VALUES ($1, $2) ON CONFLICT (account_id) DO UPDATE SET context = excluded.context', [session.id, context],
          );
          return send(200, { context });
        }
      }

      if (path === '/api/workspace/context-documents') {
        if (req.method === 'GET') {
          const result = await db.query(
            'SELECT id, name, kind, content, summary FROM context_documents WHERE account_id = $1 ORDER BY created_at DESC, id DESC',
            [session.id],
          );
          return send(200, { documents: result.rows });
        }
        if (req.method === 'POST') {
          const { name, kind, content, summary } = await json(req);
          if (typeof name !== 'string' || name.length > 255 || !name.trim() || /[\x00-\x1F]/.test(name) ||
              !['text', 'table'].includes(kind) || typeof content !== 'string' || !content.trim() ||
              content.length > 8000 || content.includes('\0') || typeof summary !== 'string' ||
              !summary.trim() || summary.length > 160 || summary.includes('\0')) {
            throw bad(400, 'Не удалось сохранить файл. Проверь имя и объём извлечённых данных.');
          }
          const fingerprint = sha256(JSON.stringify([name, content]));
          const document = await db.transaction(async tx => {
            await tx.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [session.id]);
            const existing = (await tx.query(
              'SELECT id, name, kind, content, summary FROM context_documents WHERE account_id = $1 AND fingerprint = $2',
              [session.id, fingerprint],
            )).rows[0];
            if (existing) return existing;
            const size = (await tx.query('SELECT count(*)::int AS count FROM context_documents WHERE account_id = $1', [session.id])).rows[0].count;
            if (size >= 6) throw bad(409, 'Можно хранить до 6 файлов. Удали один, чтобы добавить новый.');
            return (await tx.query(
              'INSERT INTO context_documents (id, account_id, name, kind, content, summary, fingerprint) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, name, kind, content, summary',
              [randomUUID(), session.id, name, kind, content, summary, fingerprint],
            )).rows[0];
          });
          return send(200, { document });
        }
      }

      const documentId = path.match(/^\/api\/workspace\/context-documents\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i)?.[1];
      if (documentId && req.method === 'DELETE') {
        await json(req);
        const result = await db.query('DELETE FROM context_documents WHERE id = $1 AND account_id = $2 RETURNING id', [documentId, session.id]);
        if (!result.rows.length) throw bad(404, 'Файл не найден.');
        return send(200, {});
      }

      if (path === '/api/workspace/artifacts') {
        if (req.method === 'GET') {
          const result = await db.query('SELECT id, kind, source, created_at FROM artifacts WHERE account_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100', [session.id]);
          return send(200, { artifacts: result.rows });
        }
        if (req.method === 'POST') {
          const { kind, lines, source } = await json(req);
          if (!artifactKinds.has(kind) || !['example', 'generated', 'context'].includes(source) || !Array.isArray(lines) || lines.length < 1 || lines.length > 24 ||
              lines.some(line => typeof line !== 'string' || !line.trim() || line.length > 5500)) {
            throw bad(400, 'Проверь тип черновика и его содержимое.');
          }
          const fingerprint = sha256(JSON.stringify([kind, source, lines]));
          const result = await db.query(
            `INSERT INTO artifacts (id, account_id, kind, lines, fingerprint, source) VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (account_id, fingerprint) DO UPDATE SET fingerprint = excluded.fingerprint RETURNING id, kind, lines, source, created_at`,
            [randomUUID(), session.id, kind, JSON.stringify(lines), fingerprint, source],
          );
          return send(200, { artifact: result.rows[0] });
        }
      }

      const artifactId = path.match(/^\/api\/workspace\/artifacts\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i)?.[1];
      if (artifactId && req.method === 'GET') {
        const result = await db.query('SELECT id, kind, lines, source, created_at FROM artifacts WHERE id = $1 AND account_id = $2', [artifactId, session.id]);
        if (!result.rows.length) throw bad(404, 'Черновик не найден.');
        return send(200, { artifact: result.rows[0] });
      }
      return send(404, { error: 'Действие не найдено.' });
    } catch (error) {
      return send(error.status || 500, { error: error.status ? error.message : 'Не удалось выполнить операцию. Попробуй ещё раз.' });
    }
  };
}
