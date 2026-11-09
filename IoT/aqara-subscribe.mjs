// Subscribes every on/off switch (Output.OnOff) to Aqara message push, so state changes are pushed to the
// push URL set in the Aqara console. Only subscribed traits are pushed. Safe to run again.
// node --env-file=.env IoT/aqara-subscribe.mjs
import { call } from './aqara-client.mjs';
import { readSession } from './aqara-session.mjs';

const accessToken = process.env.AQARA_ACCESS_TOKEN || readSession()?.accessToken;
if (!accessToken) {
  console.error('Run aqara-setup.mjs first (or set AQARA_ACCESS_TOKEN).');
  process.exit(1);
}

const devices = (await call('query.device.info', { pageNum: 1, pageSize: 50 }, accessToken)).data || [];
const traits = [];
for (const d of devices) {
  const layout = (await call('spec.query.qlinkmodel.config', { models: [d.model] }, accessToken)).data?.[d.model];
  const codePaths = (layout?.endpoints || [])
    .filter((ep) => ep.functions?.some((fn) => fn.functionCode === 'Output' && fn.traits?.some((tr) => tr.traitCode === 'OnOff')))
    .map((ep) => `${ep.endpointId}.Output.OnOff`);
  if (codePaths.length) traits.push({ deviceId: d.did, codePaths, attach: 'homemanager' });
}

if (!traits.length) {
  console.log('No on/off switches found, nothing to subscribe.');
  process.exit(0);
}
await call('spec.config.trait.subscribe', { traits }, accessToken);
for (const t of traits) console.log(`Subscribed ${t.deviceId}: ${t.codePaths.join(', ')}`);
