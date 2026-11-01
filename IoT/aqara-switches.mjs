// Lists and toggles Aqara on/off switches through the trait API.
// A switch is any endpoint whose model exposes the Output.OnOff trait.
import { readSession, saveSession } from './aqara-session.mjs';

const FUNCTION_CODE = 'Output';
const TRAIT_CODE = 'OnOff';
const REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000;
const TOKEN_ERRORS = new Set([108, 109]);

export class AqaraServiceError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function createSwitchService(client) {
  const layoutCache = new Map(); // model -> [endpointId]

  async function refresh(session) {
    const result = await client.call('config.auth.refreshToken', { refreshToken: session.refreshToken });
    return saveSession(result, session);
  }

  // Runs fn(accessToken), refreshing the token first when it is about to expire or was rejected.
  async function withToken(fn) {
    let session = readSession();
    if (!session?.accessToken && !session?.refreshToken) {
      throw new AqaraServiceError('not-authorized', 'No Aqara session. Run IoT/aqara-setup.mjs.');
    }
    try {
      if (session.expiresAt - Date.now() < REFRESH_MARGIN_MS) session = await refresh(session);
      return await fn(session.accessToken);
    } catch (err) {
      if (!TOKEN_ERRORS.has(err.code)) throw err;
      try {
        session = await refresh(session);
      } catch {
        throw new AqaraServiceError('not-authorized', 'Aqara session expired. Run IoT/aqara-setup.mjs again.');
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

  async function listSwitches() {
    return withToken(async (accessToken) => {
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

  async function setSwitch({ did, endpointId, on }) {
    if (typeof did !== 'string' || !Number.isInteger(endpointId) || typeof on !== 'boolean') {
      throw new AqaraServiceError('bad-request', 'did, endpointId and on are required.');
    }
    return withToken(async (accessToken) => {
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
