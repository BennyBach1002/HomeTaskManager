// Aqara session (openId + tokens).
// Dev: kept in IoT/.aqara-session.json, which is git-ignored.
// Deployed (read-only filesystem): seeded from AQARA_OPEN_ID / AQARA_REFRESH_TOKEN (and optionally
// AQARA_ACCESS_TOKEN, AQARA_TOKEN_EXPIRES_AT) and refreshed tokens are kept in memory for the warm instance.
import { readFileSync, writeFileSync } from 'node:fs';

export const SESSION_FILE = new URL('./.aqara-session.json', import.meta.url);

let memory = null;

function fromEnv() {
  const { AQARA_OPEN_ID, openId, AQARA_ACCESS_TOKEN, AQARA_REFRESH_TOKEN, AQARA_TOKEN_EXPIRES_AT } = process.env;
  if (!AQARA_ACCESS_TOKEN && !AQARA_REFRESH_TOKEN) return null;
  return {
    openId: AQARA_OPEN_ID || openId,
    accessToken: AQARA_ACCESS_TOKEN || '',
    refreshToken: AQARA_REFRESH_TOKEN || '',
    // Unknown expiry: refresh on first use if we can, otherwise trust the access token until Aqara rejects it.
    expiresAt: Number(AQARA_TOKEN_EXPIRES_AT) || (AQARA_REFRESH_TOKEN ? 0 : Infinity),
  };
}

export function readSession() {
  try {
    return JSON.parse(readFileSync(SESSION_FILE, 'utf8'));
  } catch {
    return memory ?? fromEnv();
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
  memory = session;
  try {
    writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2), { mode: 0o600 });
  } catch {
    // Read-only filesystem (serverless): the in-memory copy is used instead.
  }
  return session;
}
