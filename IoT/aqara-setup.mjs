// One-off Aqara setup: authorizes an Aqara account, saves the session for the dev server
// (IoT/.aqara-session.json, git-ignored) and lists the account's devices.
// Run: node --env-file=.env IoT/aqara-setup.mjs   (optional: AQARA_ACCOUNT)
import { createInterface } from 'node:readline/promises';
import { call } from './aqara-client.mjs';
import { saveSession } from './aqara-session.mjs';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const account = process.env.AQARA_ACCOUNT || (await rl.question('Aqara account (email or phone): ')).trim();

// Aqara-account mode caps the access token at 30 days (1-10y is for virtual accounts only).
// The server refreshes it before it lapses, so the refresh token must stay current (it is kept in Firestore).
await call('config.auth.getAuthCode', { account, accountType: 0, accessTokenValidity: '30d' });
console.log('Verification code sent to your Aqara account.');
const authCode = (await rl.question('Enter the code: ')).trim();
rl.close();

const token = await call('config.auth.getToken', { authCode, account, accountType: 0 });
const session = saveSession(token);
console.log('\n--- Account ---');
console.log('openId:   ', session.openId);
console.log('expires:  ', new Date(session.expiresAt).toISOString());
console.log('Tokens saved to IoT/.aqara-session.json (git-ignored). Not printed on purpose.');
console.log('Open the Smart home page once while signed in: the server copies the session to households/{id}/apis/aqara.');

const devices = await call('query.device.info', { pageNum: 1, pageSize: 50 }, session.accessToken);
console.log('\n--- Devices ---');
for (const d of devices.data || []) {
  console.log(`${d.did}  |  ${d.deviceName || '(no name)'}  |  ${d.model}  |  parent: ${d.parentDid || '-'}`);
}
if (!devices.data?.length) console.log('No devices returned.');
