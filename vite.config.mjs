import { defineConfig, loadEnv } from 'vite';
import { createStrategist } from './server/strategist.mjs';

export default defineConfig(({ mode }) => {
  const local = loadEnv(mode, process.cwd(), 'GIGACHAT_');
  const get = name => process.env[name] || local[name];
  const middleware = createStrategist({
    credentials: get('GIGACHAT_CREDENTIALS'),
    scope: get('GIGACHAT_SCOPE') || 'GIGACHAT_API_PERS',
    model: get('GIGACHAT_MODEL') || 'GigaChat',
  });
  return {
    plugins: [{
      name: 'strategy-api',
      configureServer(server) { server.middlewares.use(middleware); },
      configurePreviewServer(server) { server.middlewares.use(middleware); },
    }],
  };
});
