import { defineConfig, loadEnv, normalizePath } from 'vite';
import { resolve } from 'node:path';
import { createStrategist } from './server/strategist.mjs';
import { createWorkspace } from './server/workspace.mjs';

export default defineConfig(({ mode }) => {
  const local = loadEnv(mode, process.cwd(), ['GIGACHAT_', 'STRATEGY_']);
  const get = name => process.env[name] || local[name];
  const middleware = createStrategist({
    credentials: get('GIGACHAT_CREDENTIALS'),
    scope: get('GIGACHAT_SCOPE') || 'GIGACHAT_API_PERS',
    model: get('GIGACHAT_MODEL') || 'GigaChat',
  });
  const dbPath = get('STRATEGY_DB_PATH');
  const workspace = createWorkspace({
    location: dbPath ? resolve(dbPath) : undefined,
    adminEmail: get('STRATEGY_ADMIN_EMAIL'),
    adminPassword: get('STRATEGY_ADMIN_PASSWORD'),
  });
  const register = server => {
    server.middlewares.use(workspace);
    server.middlewares.use(middleware);
  };
  return {
    server: { fs: { deny: [
      '.env', '.env.*', '*.{crt,pem}', '**/.git/**',
      ...(dbPath ? [normalizePath(resolve(dbPath)), normalizePath(resolve(dbPath)) + '/**'] : []),
    ] } },
    plugins: [{
      name: 'strategy-api',
      configureServer: register,
      configurePreviewServer: register,
    }],
  };
});
