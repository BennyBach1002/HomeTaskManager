// Probes what each device exposes. Tries (1) the model's resource list, (2) reading values with no
// resource filter, (3) reading some common resource IDs one by one.
// AQARA_ACCESS_TOKEN="<token>" node --env-file=.env IoT/aqara-resources.mjs
// Optional: AQARA_PROBE_IDS="4.1.85,3.1.85" to test extra resource IDs.
import { call } from './aqara-client.mjs';
import { readSession } from './aqara-session.mjs';

const accessToken = process.env.AQARA_ACCESS_TOKEN || readSession()?.accessToken;
if (!accessToken) {
  console.error('Run aqara-setup.mjs first (or set AQARA_ACCESS_TOKEN).');
  process.exit(1);
}

const COMMON_IDS = ['4.1.85', '4.2.85', '3.1.85', '8.0.2008', '8.0.2001', '0.1.85', '0.2.85', '13.1.85', '14.1.85', '14.2.85'];
const probeIds = [...COMMON_IDS, ...(process.env.AQARA_PROBE_IDS || '').split(',').filter(Boolean)];

const short = (v) => JSON.stringify(v).slice(0, 500);

async function attempt(label, intent, data) {
  try {
    console.log(`  ${label}:`, short(await call(intent, data, accessToken)));
  } catch (err) {
    console.log(`  ${label}: ${err.message.replace(/^.*failed: /, '')}`);
  }
}

const devices = (await call('query.device.info', { pageNum: 1, pageSize: 50 }, accessToken)).data || [];

for (const d of devices) {
  console.log(`\n=== ${d.deviceName || '(no name)'}  |  ${d.did}  |  ${d.model} ===`);
  console.log('  device info:', short(d));
  await attempt('model resources', 'query.resource.info', { model: d.model });
  await attempt('values, no filter', 'query.resource.value', { resources: [{ subjectId: d.did }] });
  for (const id of probeIds) {
    await attempt(`value ${id}`, 'query.resource.value', { resources: [{ subjectId: d.did, resourceIds: [id] }] });
  }
}

// Trait API probe (newer interface): trait layout per model, then a Reachable read per device.
console.log('\n=== Trait API: model layouts ===');
const models = [...new Set(devices.map((d) => d.model))];
for (const m of models) await attempt(m, 'spec.query.qlinkmodel.config', { models: [m] });
console.log('\n=== resource names by device ===');
await attempt('query.resource.name', 'query.resource.name', { subjectIds: devices.map((d) => d.did) });
