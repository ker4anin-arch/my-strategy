import { defineConfig, loadEnv, normalizePath } from 'vite';
import { resolve } from 'node:path';
import { loadStrategyKnowledge } from './server/strategy-knowledge.mjs';
import { createStrategist } from './server/strategist.mjs';
import { createWorkspace } from './server/workspace.mjs';

export default defineConfig(({ mode }) => {
  const local = loadEnv(mode, process.cwd(), ['GIGACHAT_', 'STRATEGY_', 'LLM_', 'QWEN_']);
  const get = name => process.env[name] || local[name];
  const provider = (get('LLM_PROVIDER') || 'gigachat').toLowerCase();
  const knowledgePath = normalizePath(resolve(get('STRATEGY_KB_PATH') || 'knowledge/strategy-2029.json'));
  let knowledge;
  const getKnowledge = () => (knowledge ??= loadStrategyKnowledge(knowledgePath).catch(error => {
    if (error.code !== 'ENOENT') console.error('Не удалось загрузить базу Стратегии 2029. Проверь файл индекса.');
    return null;
  }));
  const middleware = createStrategist({
    getKnowledge,
    provider,
    credentials: get('GIGACHAT_CREDENTIALS'),
    scope: get('GIGACHAT_SCOPE') || 'GIGACHAT_API_PERS',
    model: provider === 'gigachat'
      ? (get('GIGACHAT_MODEL') || 'GigaChat')
      : (get('QWEN_MODEL') || 'qwen3.5-plus'),
    apiKey: get('QWEN_API_KEY'),
    baseUrl: get('QWEN_BASE_URL') || 'https://api.mulerouter.ai/v1',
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
      '.env', '.env.*', '*.{crt,pem}', '**/.git/**', knowledgePath,
      ...(dbPath ? [normalizePath(resolve(dbPath)), normalizePath(resolve(dbPath)) + '/**'] : []),
    ] } },
    plugins: [{
      name: 'strategy-api',
      configureServer: register,
      configurePreviewServer: register,
    }],
  };
});
