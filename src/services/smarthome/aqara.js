// Client for the Aqara endpoints (/api/aqara/*). The server keeps the AppKey and tokens.

async function request(path, options) {
  let response;
  try {
    response = await fetch(`/api/aqara${path}`, options);
  } catch {
    throw Object.assign(new Error("Can't reach the Aqara service."), { code: "unreachable" });
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON: the route does not exist (for example in a production build).
  }
  if (!response.ok || !body) {
    throw Object.assign(new Error(body?.error ?? "Aqara request failed."), {
      code: body?.code ?? "unreachable",
    });
  }
  return body;
}

export async function fetchAqaraSwitches() {
  const { switches } = await request("/switches");
  return switches;
}

export async function setAqaraSwitch({ did, endpointId, on }) {
  await request("/switches/toggle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ did, endpointId, on }),
  });
}
