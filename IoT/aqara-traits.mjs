// Prints each device's traits (endpoint / function / trait, read-write flags) and current values.
// AQARA_ACCESS_TOKEN="<token>" node --env-file=.env IoT/aqara-traits.mjs
import { call } from './aqara-client.mjs';
import { readSession } from './aqara-session.mjs';

const accessToken = process.env.AQARA_ACCESS_TOKEN || readSession()?.accessToken;
if (!accessToken) {
  console.error('Run aqara-setup.mjs first (or set AQARA_ACCESS_TOKEN).');
  process.exit(1);
}

const devices = (await call('query.device.info', { pageNum: 1, pageSize: 50 }, accessToken)).data || [];

for (const d of devices) {
  console.log(`\n=== ${d.deviceName}  |  ${d.did}  |  ${d.model}  |  state:${d.state} ===`);
  const layout = (await call('spec.query.qlinkmodel.config', { models: [d.model] }, accessToken)).data[d.model];
  const traits = [];
  for (const ep of layout.endpoints) {
    for (const fn of ep.functions) {
      for (const tr of fn.traits) {
        traits.push({ endpointId: ep.endpointId, functionCode: fn.functionCode, traitCode: tr.traitCode, p: tr.parameter });
      }
    }
  }
  const readable = traits.filter((t) => t.p.readable);
  const values = new Map();
  for (let i = 0; i < readable.length; i += 50) {
    const batch = readable.slice(i, i + 50).map(({ endpointId, functionCode, traitCode }) => ({
      deviceId: d.did, endpointId, functionCode, traitCode,
    }));
    try {
      const res = await call('spec.query.trait', { traits: batch }, accessToken);
      for (const r of res.data || res) values.set(`${r.endpointId}/${r.functionCode}/${r.traitCode}`, r.value);
    } catch (err) {
      console.log('  read failed:', err.message.replace(/^.*failed: /, ''));
    }
  }
  for (const t of traits) {
    const rw = `${t.p.readable ? 'R' : '-'}${t.p.writable ? 'W' : '-'}${t.p.subscribable ? 'S' : '-'}`;
    const v = values.get(`${t.endpointId}/${t.functionCode}/${t.traitCode}`);
    console.log(`ep${t.endpointId}  ${t.functionCode}.${t.traitCode}  [${rw}]  ${t.p.type}  value:${v === undefined ? '-' : JSON.stringify(v)}`);
  }
}
