// Prints what /api/aqara/switches returns (on/off plus power), using the local Aqara session.
// node --env-file=.env IoT/aqara-switches-check.mjs
import { call } from './aqara-client.mjs';
import { createSwitchService } from './aqara-switches.mjs';

const switches = await createSwitchService({ call }).listSwitches();
console.table(
  switches.map(({ name, channel, online, on, currentPower, cumulativeEnergy }) => ({
    name, channel, online, on, 'power (W)': currentPower, 'energy (Wh)': cumulativeEnergy,
  })),
);
