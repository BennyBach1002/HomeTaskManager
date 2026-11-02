import { afterEach, describe, expect, it, vi } from "vitest";
import { createAqaraApi } from "../aqara-api.mjs";
import { createFirestoreStore } from "../aqara-firestore.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const userDoc = (householdId) => ({ fields: householdId ? { householdId: { stringValue: householdId } } : {} });
const sessionDoc = {
  fields: {
    openId: { stringValue: "open-1" },
    accessToken: { stringValue: "access-1" },
    refreshToken: { stringValue: "refresh-1" },
    expiresAt: { integerValue: "1900000000000" },
  },
};

function mockFetch(routes) {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init = {}) => {
      calls.push({ url: String(url), method: init.method ?? "GET", body: init.body });
      for (const [match, respond] of routes) {
        if (String(url).includes(match) && (!respond.method || respond.method === (init.method ?? "GET"))) {
          return respond.reply();
        }
      }
      return json({ error: { message: "unexpected" } }, 500);
    }),
  );
  return calls;
}

const route = (reply, method) => Object.assign({ reply }, method && { method });
const local = (session = null) => ({ read: vi.fn(() => session), save: vi.fn((r, p) => ({ ...p, ...r })) });

afterEach(() => vi.unstubAllGlobals());

describe("createFirestoreStore", () => {
  const base = { projectId: "proj", idToken: "tok", uid: "u1" };

  it("reads the session from households/{id}/apis/aqara", async () => {
    mockFetch([
      ["/documents/users/u1", route(() => json(userDoc("h1")))],
      ["/documents/households/h1/apis/aqara", route(() => json(sessionDoc))],
    ]);
    const session = await createFirestoreStore({ ...base, local: local() }).read();
    expect(session).toMatchObject({ openId: "open-1", accessToken: "access-1", refreshToken: "refresh-1", expiresAt: 1900000000000 });
  });

  it("copies the local session up when the document does not exist", async () => {
    const calls = mockFetch([
      ["/documents/users/u1", route(() => json(userDoc("h1")))],
      ["/documents/households/h1/apis/aqara", route(() => json({}, 404), "GET")],
      ["/documents/households/h1/apis/aqara", route(() => json({}), "PATCH")],
    ]);
    const seed = { openId: "o", accessToken: "a", refreshToken: "r", expiresAt: 5 };
    const session = await createFirestoreStore({ ...base, local: local(seed) }).read();
    expect(session).toBe(seed);
    const patch = calls.find((c) => c.method === "PATCH");
    expect(JSON.parse(patch.body).fields.accessToken).toEqual({ stringValue: "a" });
  });

  it("replaces the stored session when the local one expires later (setup re-run)", async () => {
    const calls = mockFetch([
      ["/documents/users/u1", route(() => json(userDoc("h1")))],
      ["/documents/households/h1/apis/aqara", route(() => json(sessionDoc), "GET")],
      ["/documents/households/h1/apis/aqara", route(() => json({}), "PATCH")],
    ]);
    const fresh = { openId: "o", accessToken: "new-a", refreshToken: "new-r", expiresAt: 1900000000001 };
    expect(await createFirestoreStore({ ...base, local: local(fresh) }).read()).toBe(fresh);
    expect(JSON.parse(calls.find((c) => c.method === "PATCH").body).fields.accessToken).toEqual({ stringValue: "new-a" });
  });

  it("keeps the stored session over an older or expiry-less local one", async () => {
    for (const seed of [{ accessToken: "x", refreshToken: "y", expiresAt: 1 }, { accessToken: "x", refreshToken: "y", expiresAt: Infinity }]) {
      const calls = mockFetch([
        ["/documents/users/u1", route(() => json(userDoc("h1")))],
        ["/documents/households/h1/apis/aqara", route(() => json(sessionDoc))],
      ]);
      const session = await createFirestoreStore({ ...base, local: local(seed) }).read();
      expect(session.accessToken).toBe("access-1");
      expect(calls.some((c) => c.method === "PATCH")).toBe(false);
    }
  });

  it("returns null and explains where it looked when nothing exists", async () => {
    mockFetch([
      ["/documents/users/u1", route(() => json(userDoc("h1")))],
      ["/documents/households/h1/apis/aqara", route(() => json({}, 404))],
    ]);
    const store = createFirestoreStore({ ...base, local: local() });
    expect(await store.read()).toBeNull();
    expect(store.missing()).toContain("households/h1/apis/aqara");
  });

  it("says when the user has no householdId", async () => {
    mockFetch([["/documents/users/u1", route(() => json(userDoc(null)))]]);
    await expect(createFirestoreStore({ ...base, local: local() }).read()).rejects.toMatchObject({
      code: "no-household",
      message: expect.stringContaining("users/u1 has no householdId"),
    });
  });

  it("reports Firestore HTTP errors with the status", async () => {
    mockFetch([["/documents/users/u1", route(() => json({ error: { message: "Missing permissions" } }, 403))]]);
    await expect(createFirestoreStore({ ...base, local: local() }).read()).rejects.toMatchObject({
      code: "firestore-error",
      message: expect.stringContaining("HTTP 403"),
    });
  });
});

describe("createAqaraApi errors", () => {
  const request = { method: "GET", route: "/switches", readBody: async () => ({}) };

  it("lists every missing env var when the Firebase API key is absent", async () => {
    const { status, payload } = await createAqaraApi({ AQARA_APP_ID: "a" })(request);
    expect(status).toBe(503);
    expect(payload.code).toBe("not-configured");
    expect(payload.error).toContain("AQARA_KEY_ID, AQARA_APP_KEY, VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID");
    expect(payload.error).not.toContain("AQARA_APP_ID,");
  });

  it("says the sign-in token is missing", async () => {
    const { status, payload } = await createAqaraApi({ VITE_FIREBASE_API_KEY: "k" })(request);
    expect(status).toBe(401);
    expect(payload.error).toContain("no Firebase sign-in token");
  });

  it("names the env vars still missing after a valid sign-in", async () => {
    mockFetch([["accounts:lookup", route(() => json({ users: [{ localId: "u1" }] }))]]);
    const { status, payload } = await createAqaraApi({ VITE_FIREBASE_API_KEY: "k" })({
      ...request,
      authorization: "Bearer t",
    });
    expect(status).toBe(503);
    expect(payload.error).toContain("AQARA_APP_ID, AQARA_KEY_ID, AQARA_APP_KEY, VITE_FIREBASE_PROJECT_ID");
  });

  it("includes Firebase's HTTP status when it rejects the token", async () => {
    mockFetch([["accounts:lookup", route(() => json({}, 400))]]);
    const { payload } = await createAqaraApi({ VITE_FIREBASE_API_KEY: "k" })({ ...request, authorization: "Bearer bad" });
    expect(payload.error).toContain("Firebase rejected the sign-in token (HTTP 400)");
  });
});
