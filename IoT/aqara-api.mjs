// Transport-independent /api/aqara/* handler, shared by the Vite dev middleware and the Vercel functions.
// Keeps the AppKey and tokens on the server; callers must send a Firebase ID token.
import { createClient } from './aqara-client.mjs';
import { AqaraServiceError, createSwitchService } from './aqara-switches.mjs';

const HTTP_STATUS = { 'not-authorized': 401, unauthenticated: 401, 'bad-request': 400, 'not-a-switch': 400 };

// Checks the Firebase ID token with the Identity Toolkit REST API (no Admin SDK or service account needed).
async function requireFirebaseUser(authorization, apiKey) {
  const idToken = /^Bearer (.+)$/.exec(authorization || '')?.[1];
  if (!idToken) throw new AqaraServiceError('unauthenticated', 'Sign in first.');
  if (!apiKey) throw new AqaraServiceError('not-configured', 'VITE_FIREBASE_API_KEY is missing.');
  let res;
  try {
    res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
  } catch {
    throw new AqaraServiceError('aqara-error', 'Could not verify the sign-in.');
  }
  if (!res.ok) throw new AqaraServiceError('unauthenticated', 'Sign in again.');
}

// env: AQARA_APP_ID, AQARA_KEY_ID, AQARA_APP_KEY, AQARA_REGION, VITE_FIREBASE_API_KEY
export function createAqaraApi(env, log = console.error) {
  const service =
    env.AQARA_APP_ID && env.AQARA_KEY_ID && env.AQARA_APP_KEY
      ? createSwitchService(
          createClient({
            appId: env.AQARA_APP_ID,
            keyId: env.AQARA_KEY_ID,
            appKey: env.AQARA_APP_KEY,
            region: env.AQARA_REGION || 'sg',
          }),
        )
      : null;

  // request: { method, route ('/switches' | '/switches/toggle'), authorization, readBody: () => Promise<object> }
  return async function handle({ method, route, authorization, readBody }) {
    try {
      if (!service) throw new AqaraServiceError('not-configured', 'AQARA_* variables are missing.');
      await requireFirebaseUser(authorization, env.VITE_FIREBASE_API_KEY);
      if (method === 'GET' && route === '/switches') {
        return { status: 200, payload: { switches: await service.listSwitches() } };
      }
      if (method === 'POST' && route === '/switches/toggle') {
        return { status: 200, payload: await service.setSwitch(await readBody()) };
      }
      return { status: 404, payload: { code: 'not-found', error: 'Unknown Aqara route.' } };
    } catch (err) {
      const known = err instanceof AqaraServiceError;
      if (!known) log(`[aqara] ${err.message}`);
      return {
        status: known ? (HTTP_STATUS[err.code] ?? 503) : 502,
        payload: {
          code: known ? err.code : 'aqara-error',
          error: known ? err.message : 'Aqara request failed.',
        },
      };
    }
  };
}

// Adapter for a Vercel Node function: route is the path after /api/aqara.
export function vercelHandler(route) {
  let handle;
  return async (req, res) => {
    handle ??= createAqaraApi(process.env);
    const { status, payload } = await handle({
      method: req.method,
      route,
      authorization: req.headers.authorization,
      readBody: async () => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {})),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(status).json(payload);
  };
}
