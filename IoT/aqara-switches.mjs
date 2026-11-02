// Lists and toggles Aqara on/off switches through the trait API.
// A switch is any endpoint whose model exposes the Output.OnOff trait.
import { readSession, saveSession } from './aqara-session.mjs';

const FUNCTION_CODE = 'Output';
const TRAIT_CODE = 'OnOff';
const REFRESH_MARGIN_MS = 7 * 24 * 60 * 60 * 1000; // tokens last 30 days at most, so refresh in the last week
const TOKEN_ERRORS = new Set([108, 109]);

export class AqaraServiceError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// Default session store: the local file / env vars (see aqara-session.mjs).
const localStore = {
  read: async () => readSession(),
  save: async (result, previous) => saveSession(result, previous),
  missing: () =>
    'No Aqara session. Run IoT/aqara-setup.mjs, or set AQARA_ACCESS_TOKEN / AQARA_REFRESH_TOKEN in the environment.',
};

export function createSwitchService(client) {
  const layoutCache = new Map(); // model -> [endpointId]

  async function refresh(store, session) {
    const result = await client.call('config.auth.refreshToken', { refreshToken: session.refreshToken });
    return store.save(result, session);
  }

  // Runs fn(accessToken), refreshing the token first when it is about to expire or was rejected.
  async function withToken(store, fn) {
    let session = await store.read();
    if (!session?.accessToken && !session?.refreshToken) {
      throw new AqaraServiceError('not-authorized', store.missing());
    }
    try {
      if (session.refreshToken && session.expiresAt - Date.now() < REFRESH_MARGIN_MS) {
        session = await refresh(store, session);
      }
      return await fn(session.accessToken);
    } catch (err) {
      if (!TOKEN_ERRORS.has(err.code)) throw err;
      if (!session.refreshToken) {
        throw new AqaraServiceError(
          'not-authorized',
          `Aqara rejected the access token (code ${err.code}) and there is no refresh token. Run IoT/aqara-setup.mjs again.`,
        );
      }
      try {
        session = await refresh(store, session);
      } catch (refreshErr) {
        if (refreshErr instanceof AqaraServiceError) throw refreshErr;
        throw new AqaraServiceError(
          'not-authorized',
          `Aqara rejected the access token and refreshing it failed (${refreshErr.message}). Run IoT/aqara-setup.mjs again.`,
        );
      }
      return fn(session.accessToken);
    }
  }

  async function switchEndpoints(model, accessToken) {
    if (!layoutCache.has(model)) {
      const result = await client.call('spec.query.qlinkmodel.config', { models: [model] }, accessToken);
      const endpoints = (result.data?.[model]?.endpoints || [])
        .filter((ep) =>
          ep.functions?.some(
            (fn) => fn.functionCode === FUNCTION_CODE && fn.traits?.some((tr) => tr.traitCode === TRAIT_CODE),
          ),
        )
        .map((ep) => ep.endpointId);
      layoutCache.set(model, endpoints);
    }
    return layoutCache.get(model);
  }

  async function listSwitches(store = localStore) {
    return withToken(store, async (accessToken) => {
      const devices = (await client.call('query.device.info', { pageNum: 1, pageSize: 50 }, accessToken)).data || [];
      const switches = [];
      for (const device of devices) {
        const endpoints = await switchEndpoints(device.model, accessToken);
        endpoints.forEach((endpointId, index) => {
          switches.push({
            id: `${device.did}:${endpointId}`,
            did: device.did,
            endpointId,
            name: device.deviceName || device.model,
            model: device.model,
            channel: index + 1,
            channels: endpoints.length,
            online: device.state === 1,
            on: null,
          });
        });
      }
      if (switches.length) {
        const traits = switches.map((s) => ({
          deviceId: s.did,
          endpointId: s.endpointId,
          functionCode: FUNCTION_CODE,
          traitCode: TRAIT_CODE,
        }));
        const result = await client.call('spec.query.trait', { traits }, accessToken);
        for (const row of result.data || result || []) {
          const match = switches.find((s) => s.did === row.deviceId && s.endpointId === row.endpointId);
          if (match && typeof row.value === 'boolean') match.on = row.value;
        }
      }
      return switches;
    });
  }

  async function setSwitch({ did, endpointId, on }, store = localStore) {
    if (typeof did !== 'string' || !Number.isInteger(endpointId) || typeof on !== 'boolean') {
      throw new AqaraServiceError('bad-request', 'did, endpointId and on are required.');
    }
    return withToken(store, async (accessToken) => {
      // Only act on endpoints we know are on/off switches.
      const devices = (await client.call('query.device.info', { dids: [did], pageNum: 1, pageSize: 1 }, accessToken)).data || [];
      const device = devices.find((d) => d.did === did);
      if (!device || !(await switchEndpoints(device.model, accessToken)).includes(endpointId)) {
        throw new AqaraServiceError('not-a-switch', 'That device is not an on/off switch.');
      }
      await client.call(
        'spec.write.trait',
        { traits: [{ deviceId: did, endpointId, functionCode: FUNCTION_CODE, traitCode: TRAIT_CODE, value: on }] },
        accessToken,
      );
      return { did, endpointId, on };
    });
  }

  return { listSwitches, setSwitch };
}
