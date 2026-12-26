// /api/tuya/ac: the air conditioners behind our Tuya infrared remote. Shared by the Vite dev
// middleware and the Vercel function in api/tuya/. The access secret stays on the server.
import { requireFirebaseUser } from './aqara-api.mjs';
import { AqaraServiceError } from './aqara-switches.mjs';
import { createTuyaClient, listDevices } from './tuya-devices.mjs';

const HTTP_STATUS = { unauthenticated: 401, 'not-authorized': 403, 'bad-request': 400 };
const REQUIRED_ENV = [
  'TUYA_ACCESS_ID',
  'TUYA_ACCESS_SECRET',
  'TUYA_HOUSEHOLD_ID',
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_PROJECT_ID',
];
// Allowed values of each AC command.
const COMMANDS = { power: [0, 1], mode: [0, 4], temp: [16, 30], wind: [0, 3] };

// The Tuya credentials are ours, so only members of our household may use them. The Firestore
// rules let members read this path, so anything but 403 means the caller is one.
async function requireMember(env, idToken) {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.VITE_FIREBASE_PROJECT_ID)}` +
      `/databases/(default)/documents/households/${encodeURIComponent(env.TUYA_HOUSEHOLD_ID)}/apis/aqara`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  if (!res.ok && res.status !== 404) {
    throw new AqaraServiceError('not-authorized', 'Only members of this home can control its devices.');
  }
}

// The hub's own room sensor. A failed read must not block AC control, so it gives nulls.
async function readRoom(request, hubId) {
  try {
    const { properties } = await request('GET', `/v2.0/cloud/thing/${hubId}/shadow/properties`);
    const value = (code) => properties.find((item) => item.code === code)?.value;
    const temp = value('temp_current'); // tenths of a degree
    return { roomTemp: temp === undefined ? null : temp / 10, humidity: value('humidity_value') ?? null };
  } catch {
    return { roomTemp: null, humidity: null };
  }
}

export async function listAcs(request) {
  const devices = await listDevices(request);
  const acs = new Map(devices.filter((d) => d.category === 'infrared_ac').map((d) => [d.id, d]));
  const found = [];
  for (const hub of devices.filter((d) => d.category === 'wsdykq')) {
    const base = `/v2.0/infrareds/${hub.id}/remotes`;
    const room = await readRoom(request, hub.id);
    for (const { remote_id: id } of await request('GET', base)) {
      const ac = acs.get(id);
      if (!ac) continue;
      const status = await request('GET', `${base}/${id}/ac/status`);
      found.push({
        id,
        hubId: hub.id,
        name: ac.name,
        online: Boolean(hub.online),
        power: Number(status.power),
        mode: Number(status.mode),
        temp: Number(status.temp),
        wind: Number(status.wind),
        ...room,
      });
    }
  }
  return found;
}

export async function sendAcCommand(request, { id, code, value } = {}) {
  const range = Object.hasOwn(COMMANDS, code) ? COMMANDS[code] : null;
  if (!range || !Number.isInteger(value) || value < range[0] || value > range[1]) {
    throw new AqaraServiceError('bad-request', 'Unknown AC command or value out of range.');
  }
  // The hub id comes from Tuya, never from the caller.
  const ac = (await listAcs(request)).find((item) => item.id === id);
  if (!ac) throw new AqaraServiceError('bad-request', 'No such air conditioner.');
  await request('POST', `/v2.0/infrareds/${ac.hubId}/air-conditioners/${ac.id}/command`, { code, value });
  return { id, code, value };
}

export function createTuyaApi(env, log = console.error) {
  return async function handle({ method, authorization, readBody }) {
    try {
      const missing = REQUIRED_ENV.filter((name) => !env[name]);
      if (missing.length) {
        throw new AqaraServiceError('not-configured', `The server is missing environment variables: ${missing.join(', ')}.`);
      }
      const { idToken } = await requireFirebaseUser(authorization, env.VITE_FIREBASE_API_KEY);
      await requireMember(env, idToken);
      const request = createTuyaClient({
        accessId: env.TUYA_ACCESS_ID,
        accessSecret: env.TUYA_ACCESS_SECRET,
        region: env.TUYA_REGION || undefined,
      });
      if (method === 'GET') return { status: 200, payload: { acs: await listAcs(request) } };
      if (method === 'POST') return { status: 200, payload: await sendAcCommand(request, await readBody()) };
      return { status: 404, payload: { code: 'not-found', error: `No Tuya route for ${method}.` } };
    } catch (err) {
      const known = err instanceof AqaraServiceError;
      if (!known) log(`[tuya] ${err.message}`);
      return {
        status: known ? (HTTP_STATUS[err.code] ?? 503) : 502,
        payload: { code: known ? err.code : 'tuya-error', error: err.message },
      };
    }
  };
}

// Adapter for a Vercel Node function.
export function vercelHandler() {
  let handle;
  return async (req, res) => {
    handle ??= createTuyaApi(process.env);
    const { status, payload } = await handle({
      method: req.method,
      authorization: req.headers.authorization,
      readBody: async () => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {})),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(status).json(payload);
  };
}
