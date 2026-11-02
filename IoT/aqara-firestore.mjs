// Aqara session kept in Firestore at households/{householdId}/apis/aqara, through the Firestore REST API
// with the caller's Firebase ID token (no Admin SDK). The household comes from users/{uid}.householdId.
// If the document does not exist yet, the local session (file or env vars) is copied up on first use.
import { AqaraServiceError } from './aqara-switches.mjs';

const SESSION_FIELDS = ['openId', 'accessToken', 'refreshToken', 'expiresAt'];

function toFields(session) {
  const fields = {};
  for (const key of ['openId', 'accessToken', 'refreshToken']) {
    if (session[key]) fields[key] = { stringValue: session[key] };
  }
  if (Number.isFinite(session.expiresAt)) fields.expiresAt = { integerValue: String(session.expiresAt) };
  return fields;
}

function fromFields(doc) {
  const f = doc.fields ?? {};
  const session = {
    openId: f.openId?.stringValue,
    accessToken: f.accessToken?.stringValue ?? '',
    refreshToken: f.refreshToken?.stringValue ?? '',
    expiresAt: Number(f.expiresAt?.integerValue),
  };
  // Unknown expiry: refresh on first use if we can, otherwise trust the access token until Aqara rejects it.
  if (!Number.isFinite(session.expiresAt)) session.expiresAt = session.refreshToken ? 0 : Infinity;
  return session;
}

// local: { read(), save(result, previous) } - the file/env/memory session in aqara-session.mjs
export function createFirestoreStore({ projectId, idToken, uid, local }) {
  let docPath = null;

  async function rest(path, { method = 'GET', body, allowMissing = false } = {}) {
    let res;
    try {
      res = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${path}`,
        {
          method,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
          body,
        },
      );
    } catch (err) {
      throw new AqaraServiceError('firestore-error', `Could not reach Firestore (${err.message}).`);
    }
    if (res.status === 404 && allowMissing) return null;
    if (!res.ok) {
      const detail = (await res.json().catch(() => null))?.error?.message ?? res.statusText;
      throw new AqaraServiceError('firestore-error', `Firestore answered HTTP ${res.status} for ${path.split('?')[0]}: ${detail}`);
    }
    return res.json();
  }

  async function resolvePath() {
    if (docPath) return docPath;
    const user = await rest(`users/${uid}`, { allowMissing: true });
    if (!user) {
      throw new AqaraServiceError('no-household', `There is no Firestore profile at users/${uid}, so the household can't be found.`);
    }
    const householdId = user.fields?.householdId?.stringValue;
    if (!householdId) {
      throw new AqaraServiceError('no-household', `users/${uid} has no householdId, so the Aqara session can't be located.`);
    }
    docPath = `households/${householdId}/apis/aqara`;
    return docPath;
  }

  async function write(path, session) {
    const mask = SESSION_FIELDS.map((key) => `updateMask.fieldPaths=${key}`).join('&');
    await rest(`${path}?${mask}`, { method: 'PATCH', body: JSON.stringify({ fields: toFields(session) }) });
  }

  return {
    async read() {
      const path = await resolvePath();
      const doc = await rest(path, { allowMissing: true });
      const stored = doc ? fromFields(doc) : null;
      const seed = local.read();
      // A local session that outlives the stored one (setup was run again) replaces it.
      // Only a known expiry counts: env vars without AQARA_TOKEN_EXPIRES_AT never overwrite Firestore.
      const newer = seed && Number.isFinite(seed.expiresAt) && (!stored || seed.expiresAt > stored.expiresAt);
      if (newer || (!stored && seed)) await write(path, seed);
      return newer ? seed : (stored ?? seed);
    },
    async save(result, previous) {
      const session = local.save(result, previous);
      await write(await resolvePath(), session);
      return session;
    },
    missing() {
      return (
        `No Aqara session found at ${docPath ?? 'households/{householdId}/apis/aqara'}, ` +
        'and there is no local session file or AQARA_ACCESS_TOKEN / AQARA_REFRESH_TOKEN env var to copy from. ' +
        'Run IoT/aqara-setup.mjs on your computer, then open the Smart home page once while signed in.'
      );
    },
  };
}
