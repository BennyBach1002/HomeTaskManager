// Dev-only Vite middleware: /api/aqara/* for the Smart home page.
// Same handler as the Vercel functions in api/aqara/ (see aqara-api.mjs).
import { loadEnv } from 'vite';
import { AqaraServiceError } from './aqara-switches.mjs';
import { createAqaraApi } from './aqara-api.mjs';
import { createTuyaApi } from './tuya-api.mjs';

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10_000) reject(new AqaraServiceError('bad-request', 'Body too large.'));
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new AqaraServiceError('bad-request', 'Invalid JSON.'));
      }
    });
  });
}

export function aqaraDevPlugin() {
  return {
    name: 'aqara-dev-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, ['AQARA_', 'TUYA_', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID']);
      const handle = createAqaraApi(env, (message) => server.config.logger.error(message));

      const tuya = createTuyaApi(env, (message) => server.config.logger.error(message));

      server.middlewares.use('/api/tuya/ac', async (req, res) => {
        const { status, payload } = await tuya({
          method: req.method,
          authorization: req.headers.authorization,
          readBody: () => readJson(req),
        });
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(payload));
      });

      server.middlewares.use('/api/aqara', async (req, res) => {
        const { status, payload } = await handle({
          method: req.method,
          route: req.url.split('?')[0],
          authorization: req.headers.authorization,
          readBody: () => readJson(req),
        });
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(payload));
      });
    },
  };
}
