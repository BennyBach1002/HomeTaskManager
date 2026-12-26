// Transport-independent /api/aqara/* handler, shared by the Vite dev middleware and the Vercel functions.
// Keeps the AppKey and tokens on the server; callers must send a Firebase ID token.
// The Aqara session lives in Firestore at households/{householdId}/apis/aqara (see aqara-firestore.mjs).
import { createClient } from './aqara-client.mjs';
import { createFirestoreStore } from './aqara-firestore.mjs';
import { readSession, saveSession } from './aqara-session.mjs';
import { AqaraServiceError, createSwitchService } from './aqara-switches.mjs';

const HTTP_STATUS = { 'not-authorized': 401, unauthenticated: 401, 'bad-request': 400, 'not-a-switch': 400 };
const REQUIRED_ENV = [
  'AQARA_APP_ID',
  'AQARA_KEY_ID',
  'AQARA_APP_KEY',
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_PROJECT_ID',
];

// Checks the Firebase ID token with the Identity Toolkit REST API (no Admin SDK or service account needed).
export async function requireFirebaseUser(authorization, apiKey) {
  const idToken = /^Bearer (.+)$/.exec(authorization || '')?.[1];
  if (!idToken) {
    throw new AqaraServiceError('unauthenticated', 'The request has no Firebase sign-in token (Authorization header). Sign in again.');
  }
  let res;
  try {
    res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
  } catch (err) {
    throw new AqaraServiceError('auth-check-failed', `Could not reach Firebase to verify the sign-in (${err.message}).`);
  }
  const uid = res.ok ? (await res.json()).users?.[0]?.localId : null;
  if (!uid) {
    throw new AqaraServiceError('unauthenticated', `Firebase rejected the sign-in token (HTTP ${res.status}). Sign in again.`);
  }
  return { uid, idToken };
}

// env: AQARA_APP_ID, AQARA_KEY_ID, AQARA_APP_KEY, AQARA_REGION, VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID
export function createAqaraApi(env, log = console.error) {
  const missing = REQUIRED_ENV.filter((name) => !env[name]);
  const service = missing.length
    ? null
    : createSwitchService(
        createClient({
          appId: env.AQARA_APP_ID,
          keyId: env.AQARA_KEY_ID,
          appKey: env.AQARA_APP_KEY,
          region: env.AQARA_REGION || 'sg',
        }),
      );
  const notConfigured = () =>
    new AqaraServiceError('not-configured', `The server is missing environment variables: ${missing.join(', ')}.`);

  // request: { method, route ('/switches' | '/switches/toggle'), authorization, readBody: () => Promise<object> }
  return async function handle({ method, route, authorization, readBody }) {
    try {
      // Without the Firebase API key nobody can be verified, so report it before the sign-in check.
      if (!env.VITE_FIREBASE_API_KEY) throw notConfigured();
      const { uid, idToken } = await requireFirebaseUser(authorization, env.VITE_FIREBASE_API_KEY);
      if (!service) throw notConfigured();
      const store = createFirestoreStore({
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        idToken,
        uid,
        local: { read: readSession, save: saveSession },
      });
      if (method === 'GET' && route === '/switches') {
        return { status: 200, payload: { switches: await service.listSwitches(store) } };
      }
      if (method === 'POST' && route === '/switches/toggle') {
        return { status: 200, payload: await service.setSwitch(await readBody(), store) };
      }
      return { status: 404, payload: { code: 'not-found', error: `No Aqara route for ${method} ${route}.` } };
    } catch (err) {
      const known = err instanceof AqaraServiceError;
      if (!known) log(`[aqara] ${err.message}`);
      return {
        status: known ? (HTTP_STATUS[err.code] ?? 503) : 502,
        // Aqara error messages ("<intent> failed: code N - ...") carry no secrets, so pass them on.
        payload: { code: known ? err.code : 'aqara-error', error: err.message || 'Aqara request failed.' },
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
