// Lists every room (position) in the Aqara account and how many devices each one holds.
// node --env-file=.env IoT/aqara-rooms-check.mjs
// Uses the local Aqara session. If the token has expired, run aqara-switches-check.mjs first: it refreshes it.
import { call } from './aqara-client.mjs';
import { readSession } from './aqara-session.mjs';

const accessToken = (await readSession())?.accessToken;
if (!accessToken) {
  console.error('No Aqara session. Run IoT/aqara-setup.mjs, or set AQARA_ACCESS_TOKEN in the environment.');
  process.exit(1);
}

const PAGE_SIZE = 50;

async function listAll(intent, extra = {}) {
  const rows = [];
  for (let pageNum = 1; ; pageNum++) {
    const result = await call(intent, { pageNum, pageSize: PAGE_SIZE, ...extra }, accessToken);
    const page = result.data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

const devices = await listAll('query.device.info');
const deviceCount = new Map();
for (const device of devices) deviceCount.set(device.positionId, (deviceCount.get(device.positionId) ?? 0) + 1);

// Homes sit at the top level and rooms below them, so walk down until there are no children.
const rows = [];
async function walk(parentPositionId, depth) {
  const positions = await listAll('query.position.info', parentPositionId ? { parentPositionId } : {});
  for (const position of positions) {
    rows.push({
      level: depth,
      name: `${'  '.repeat(depth)}${position.positionName}`,
      positionId: position.positionId,
      devices: deviceCount.get(position.positionId) ?? 0,
    });
    await walk(position.positionId, depth + 1);
  }
}
await walk(null, 0);

console.log(`positions: ${rows.length}, devices: ${devices.length}`);
console.table(rows.map(({ name, positionId, devices }) => ({ name, positionId, devices })));

console.table(
  devices.map((device) => ({
    device: device.deviceName || device.model,
    room: rows.find((row) => row.positionId === device.positionId)?.name.trim() ?? '(not listed)',
    model: device.model,
  })),
);

const known = new Set(rows.map((row) => row.positionId));
const strays = [...deviceCount].filter(([positionId]) => !known.has(positionId));
if (strays.length) console.log('devices in a position not listed above:', Object.fromEntries(strays));
