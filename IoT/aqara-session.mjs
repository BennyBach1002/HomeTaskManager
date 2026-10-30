// Local Aqara session (openId + tokens) kept in IoT/.aqara-session.json, which is git-ignored.
// Dev stand-in for the Firestore document a Cloud Function would use.
import { readFileSync, writeFileSync } from 'node:fs';

export const SESSION_FILE = new URL('./.aqara-session.json', import.meta.url);

export function readSession() {
  try {
    return JSON.parse(readFileSync(SESSION_FILE, 'utf8'));
  } catch {
    return null;
  }
}

// Accepts the result of config.auth.getToken / refreshToken.
export function saveSession({ openId, accessToken, refreshToken, expiresIn }, previous = {}) {
  const session = {
    openId: openId || previous.openId,
    accessToken,
    refreshToken,
    expiresAt: Date.now() + Number(expiresIn) * 1000,
  };
  writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2), { mode: 0o600 });
  return session;
}
