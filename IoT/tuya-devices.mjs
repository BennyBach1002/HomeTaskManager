// Lists every device in the Tuya Smart / Smart Life app accounts linked to our Tuya cloud project.
// node --env-file=.env IoT/tuya-devices.mjs
// Server-side only: the access secret must never reach the browser.
import { createHash, createHmac } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const HOSTS = {
  sg: 'openapi-sg.iotbing.com',
  cn: 'openapi.tuyacn.com',
  us: 'openapi.tuyaus.com',
  eu: 'openapi.tuyaeu.com',
  in: 'openapi.tuyain.com',
};

export function createTuyaClient({ accessId, accessSecret, region = 'sg' }) {
  if (!HOSTS[region]) throw new Error(`Unknown Tuya region "${region}". Use one of: ${Object.keys(HOSTS).join(', ')}`);

  // Query keys in `path` must be in alphabetical order, they are signed.
  async function send(method, path, body, token = '') {
    const t = String(Date.now());
    const text = body ? JSON.stringify(body) : '';
    const stringToSign = [method, createHash('sha256').update(text).digest('hex'), '', path].join('\n');
    const sign = createHmac('sha256', accessSecret)
      .update(accessId + token + t + stringToSign)
      .digest('hex')
      .toUpperCase();
    const headers = { client_id: accessId, sign, sign_method: 'HMAC-SHA256', t };
    if (token) headers.access_token = token;
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(`https://${HOSTS[region]}${path}`, { method, headers, body: text || undefined });
    const json = await res.json();
    if (!json.success) throw new Error(`Tuya ${path} failed: code ${json.code} - ${json.msg}`);
    return json.result;
  }

  // shortcut: a new token on each client, cache it with its expiry if Tuya's rate limit is ever hit.
  let token;
  return async function request(method, path, body) {
    token ??= send('GET', '/v1.0/token?grant_type=1').then((result) => result.access_token);
    return send(method, path, body, await token);
  };
}

export async function listDevices(request) {
  const devices = [];
  let lastRowKey = '';
  let page;
  do {
    const after = lastRowKey ? `last_row_key=${lastRowKey}&` : '';
    page = await request('GET', `/v1.0/iot-01/associated-users/devices?${after}size=50`);
    devices.push(...page.devices);
    lastRowKey = page.last_row_key;
  } while (page.has_more);
  return devices;
}

export async function listTuyaDevices(config) {
  return listDevices(createTuyaClient(config));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { TUYA_ACCESS_ID, TUYA_ACCESS_SECRET, TUYA_REGION } = process.env;
  if (!TUYA_ACCESS_ID || !TUYA_ACCESS_SECRET) {
    console.error('Set TUYA_ACCESS_ID and TUYA_ACCESS_SECRET first (node --env-file=.env ...).');
    process.exit(1);
  }
  const devices = await listTuyaDevices({
    accessId: TUYA_ACCESS_ID,
    accessSecret: TUYA_ACCESS_SECRET,
    region: TUYA_REGION || undefined,
  });
  // Only these columns: the raw records carry local_key, a device secret.
  console.table(devices.map(({ name, id, category, product_name, online }) => ({ name, id, category, product_name, online })));
}
