// Client for the smart home endpoints (/api/aqara/*, /api/tuya/*). The server keeps the keys and tokens.

import { auth } from "../firebase/client";

export async function request(path, options = {}) {
  let response;
  try {
    // The server only answers signed-in users.
    const idToken = await auth.currentUser?.getIdToken();
    response = await fetch(`/api${path}`, {
      ...options,
      headers: {
        ...options.headers,
        ...(idToken && { Authorization: `Bearer ${idToken}` }),
      },
    });
  } catch (err) {
    throw Object.assign(new Error(`Can't reach /api${path} (${err.message}).`), {
      code: "unreachable",
    });
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON: the route does not exist (for example in a production build).
  }
  if (!body) {
    throw Object.assign(
      new Error(
        `/api${path} answered HTTP ${response.status} without JSON. The endpoint is probably not deployed here.`,
      ),
      { code: "unreachable" },
    );
  }
  if (!response.ok) {
    throw Object.assign(
      new Error(body.error ?? `/api${path} answered HTTP ${response.status}.`),
      { code: body.code ?? "unknown" },
    );
  }
  return body;
}

export async function fetchAqaraSwitches() {
  const { switches } = await request("/aqara/switches");
  return switches;
}

export async function setAqaraSwitch({ did, endpointId, on }) {
  await request("/aqara/switches/toggle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ did, endpointId, on }),
  });
}
