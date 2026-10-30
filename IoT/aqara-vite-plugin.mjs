// Dev-only Vite middleware: /api/aqara/* for the Smart home page.
// Keeps the AppKey and tokens on the server; the browser never sees them.
// A deployed app needs the same endpoints as a Cloud Function (with Firebase auth).
import { loadEnv } from 'vite';
import { createClient } from './aqara-client.mjs';
import { AqaraServiceError, createSwitchService } from './aqara-switches.mjs';

const HTTP_STATUS = { 'not-authorized': 401, 'bad-request': 400, 'not-a-switch': 400 };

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
      const env = loadEnv(server.config.mode, server.config.root, 'AQARA_');
      let service = null;
      if (env.AQARA_APP_ID && env.AQARA_KEY_ID && env.AQARA_APP_KEY) {
        service = createSwitchService(
          createClient({
            appId: env.AQARA_APP_ID,
            keyId: env.AQARA_KEY_ID,
            appKey: env.AQARA_APP_KEY,
            region: env.AQARA_REGION || 'sg',
          }),
        );
      }

      server.middlewares.use('/api/aqara', async (req, res) => {
        const send = (status, payload) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(payload));
        };
        const route = req.url.split('?')[0];
        try {
          if (!service) throw new AqaraServiceError('not-configured', 'AQARA_* variables are missing from .env.');
          if (req.method === 'GET' && route === '/switches') {
            return send(200, { switches: await service.listSwitches() });
          }
          if (req.method === 'POST' && route === '/switches/toggle') {
            return send(200, await service.setSwitch(await readJson(req)));
          }
          return send(404, { code: 'not-found', error: 'Unknown Aqara route.' });
        } catch (err) {
          const known = err instanceof AqaraServiceError;
          if (!known) server.config.logger.error(`[aqara] ${err.message}`);
          send(known ? (HTTP_STATUS[err.code] ?? 503) : 502, {
            code: known ? err.code : 'aqara-error',
            error: known ? err.message : 'Aqara request failed.',
          });
        }
      });
    },
  };
}
