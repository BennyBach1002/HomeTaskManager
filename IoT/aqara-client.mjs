// Aqara Open API helper (request signing + call), shared by the IoT scripts and the dev server.
import { createHash, randomBytes } from 'node:crypto';

export function createClient({ appId, keyId, appKey, region = 'sg' }) {
  const endpoint = `https://open-${region}.aqara.com/v3.0/open/api`;

  // Sign = md5(lowercase("Accesstoken=..&Appid=..&Keyid=..&Nonce=..&Time=.." + AppKey))
  // Accesstoken is left out when there is no token yet.
  function buildHeaders(accessToken) {
    const nonce = randomBytes(8).toString('hex');
    const time = String(Date.now());
    const parts = [];
    if (accessToken) parts.push(`Accesstoken=${accessToken}`);
    parts.push(`Appid=${appId}`, `Keyid=${keyId}`, `Nonce=${nonce}`, `Time=${time}`);
    const sign = createHash('md5')
      .update((parts.join('&') + appKey).toLowerCase())
      .digest('hex');
    const headers = {
      'Content-Type': 'application/json',
      Appid: appId,
      Keyid: keyId,
      Nonce: nonce,
      Time: time,
      Sign: sign,
    };
    if (accessToken) headers.Accesstoken = accessToken;
    return headers;
  }

  async function call(intent, data, accessToken) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(accessToken),
      body: JSON.stringify({ intent, data }),
    });
    const json = await res.json();
    if (json.code !== 0) {
      const err = new Error(`${intent} failed: code ${json.code} - ${json.message || ''} | ${json.msgDetails || ''}`);
      err.code = json.code;
      throw err;
    }
    return json.result;
  }

  return { call };
}

// Client for the scripts: reads AQARA_* from the environment (node --env-file=.env ...).
let envClient;
export function call(intent, data, accessToken) {
  if (!envClient) {
    const { AQARA_APP_ID, AQARA_KEY_ID, AQARA_APP_KEY, AQARA_REGION } = process.env;
    if (!AQARA_APP_ID || !AQARA_KEY_ID || !AQARA_APP_KEY) {
      console.error('Set AQARA_APP_ID, AQARA_KEY_ID and AQARA_APP_KEY first (node --env-file=.env ...).');
      process.exit(1);
    }
    envClient = createClient({
      appId: AQARA_APP_ID,
      keyId: AQARA_KEY_ID,
      appKey: AQARA_APP_KEY,
      region: AQARA_REGION || 'sg',
    });
  }
  return envClient.call(intent, data, accessToken);
}
