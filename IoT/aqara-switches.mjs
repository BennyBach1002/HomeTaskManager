// Lists and toggles Aqara on/off switches through the trait API.
// A switch is any endpoint whose model exposes the Output.OnOff trait.
import { readSession, saveSession } from './aqara-session.mjs';

const FUNCTION_CODE = 'Output';
const TRAIT_CODE = 'OnOff';
const LABEL_FUNCTION = 'EndpointLabel'; // the name set for each channel in the Aqara app
const LABEL_TRAIT = 'EndpointName';
const MAX_TRAITS_PER_QUERY = 50;
const ENERGY_FUNCTION = 'EnergyManagement';
const ENERGY_TRAITS = { CurrentPower: 'currentPower', CumulativeEnergyConsumption: 'cumulativeEnergy' };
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

  async function modelLayout(model, accessToken) {
    if (!layoutCache.has(model)) {
      const result = await client.call('spec.query.qlinkmodel.config', { models: [model] }, accessToken);
      const all = result.data?.[model]?.endpoints || [];
      const hasTrait = (ep, functionCode, traitCode) =>
        ep.functions?.some((fn) => fn.functionCode === functionCode && fn.traits?.some((tr) => tr.traitCode === traitCode));
      layoutCache.set(model, {
        switches: all.filter((ep) => hasTrait(ep, FUNCTION_CODE, TRAIT_CODE)).map((ep) => ep.endpointId),
        // Power is reported once per device (not per button), on the endpoint with EnergyManagement.
        energy: all.find((ep) => hasTrait(ep, ENERGY_FUNCTION, 'CurrentPower'))?.endpointId ?? null,
      });
    }
    return layoutCache.get(model);
  }

  const switchEndpoints = async (model, accessToken) => (await modelLayout(model, accessToken)).switches;

  // spec.query.trait accepts at most 50 traits, so ask in chunks.
  async function queryTraits(traits, accessToken) {
    const rows = [];
    for (let i = 0; i < traits.length; i += MAX_TRAITS_PER_QUERY) {
      const result = await client.call(
        'spec.query.trait',
        { traits: traits.slice(i, i + MAX_TRAITS_PER_QUERY) },
        accessToken,
      );
      rows.push(...(result.data || result || []));
    }
    return rows;
  }

  async function listSwitches(store = localStore) {
    return withToken(store, async (accessToken) => {
      const devices = (await client.call('query.device.info', { pageNum: 1, pageSize: 50 }, accessToken)).data || [];
      const switches = [];
      const energyReads = []; // one per device that reports power
      for (const device of devices) {
        const layout = await modelLayout(device.model, accessToken);
        const endpoints = layout.switches;
        if (endpoints.length && layout.energy !== null) {
          energyReads.push({ did: device.did, endpointId: layout.energy });
        }
        endpoints.forEach((endpointId, index) => {
          switches.push({
            id: `${device.did}:${endpointId}`,
            did: device.did,
            endpointId,
            name: device.deviceName || device.model,
            model: device.model,
            channel: index + 1,
            channels: endpoints.length,
            label: null, // channel name from the Aqara app, e.g. "Đèn phòng"
            online: device.state === 1,
            on: null,
            currentPower: null, // watts, for the whole device (same on every channel)
            cumulativeEnergy: null, // Wh counter, for the whole device
          });
        });
      }
      if (switches.length) {
        const onOffRows = await queryTraits(
          switches.map((s) => ({
            deviceId: s.did,
            endpointId: s.endpointId,
            functionCode: FUNCTION_CODE,
            traitCode: TRAIT_CODE,
          })),
          accessToken,
        );
        for (const row of onOffRows) {
          const match = switches.find((s) => s.did === row.deviceId && s.endpointId === row.endpointId);
          if (match && typeof row.value === 'boolean') match.on = row.value;
        }
        try {
          const labelRows = await queryTraits(
            switches.map((s) => ({
              deviceId: s.did,
              endpointId: s.endpointId,
              functionCode: LABEL_FUNCTION,
              traitCode: LABEL_TRAIT,
            })),
            accessToken,
          );
          for (const row of labelRows) {
            const match = switches.find((s) => s.did === row.deviceId && s.endpointId === row.endpointId);
            if (match && typeof row.value === 'string' && row.value.trim()) match.label = row.value.trim();
          }
        } catch (err) {
          // Channel names are optional: a failed read must not hide the switches.
          if (TOKEN_ERRORS.has(err.code)) throw err;
        }
      }
      if (energyReads.length) {
        const traits = energyReads.flatMap(({ did, endpointId }) =>
          Object.keys(ENERGY_TRAITS).map((traitCode) => ({
            deviceId: did,
            endpointId,
            functionCode: ENERGY_FUNCTION,
            traitCode,
          })),
        );
        try {
          const result = await client.call('spec.query.trait', { traits }, accessToken);
          for (const row of result.data || result || []) {
            const field = ENERGY_TRAITS[row.traitCode];
            if (!field || typeof row.value !== 'number') continue;
            for (const s of switches) if (s.did === row.deviceId) s[field] = row.value;
          }
        } catch (err) {
          // Power is optional: a failed read must not hide the switches.
          if (TOKEN_ERRORS.has(err.code)) throw err;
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
