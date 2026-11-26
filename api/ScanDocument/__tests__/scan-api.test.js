import { afterEach, describe, expect, it, vi } from "vitest";
import { createScanApi, parseScanReply } from "../_scan-api.mjs";

const env = {
  ANTHROPIC_API_KEY: "test-key",
  VITE_FIREBASE_API_KEY: "test-fb",
  VITE_FIREBASE_PROJECT_ID: "test-project",
};
const IMAGE = { mediaType: "image/jpeg", data: "aGVsbG8=" };

const reply = (over = {}) => ({
  verdict: "document",
  title: " Electricity bill ",
  category: "utility",
  provider: "EVN",
  referenceNumber: "PA01",
  amount: "1250000",
  currency: "VND",
  billingCycle: "monthly",
  billingPeriodStart: "2026-10-01",
  billingPeriodEnd: "2026-10-31",
  dueDate: "2026-11-15",
  renewalDate: "",
  description: "",
  ...over,
});

const memberProfile = { fields: { householdId: { stringValue: "home-1" } } };

// Answers the sign-in check, the users/uid-1 read and Claude.
function mockFetch(claude, profile = memberProfile) {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init) => {
      const u = String(url);
      calls.push({ url: u, body: init?.body ? JSON.parse(init.body) : null });
      if (u.includes("identitytoolkit")) {
        return { ok: true, status: 200, json: async () => ({ users: [{ localId: "uid-1" }] }) };
      }
      if (u.includes("firestore.googleapis.com")) {
        return { ok: true, status: 200, json: async () => profile };
      }
      return { ok: true, status: 200, json: async () => claude };
    }),
  );
  return calls;
}

const scan = (body, authorization = "Bearer token") =>
  createScanApi(env, () => {})({ method: "POST", authorization, readBody: async () => body });

const answer = (value, stop_reason = "end_turn") => ({
  stop_reason,
  content: [{ type: "text", text: JSON.stringify(value) }],
});

afterEach(() => vi.unstubAllGlobals());

describe("parseScanReply", () => {
  it("returns a trimmed draft for a document", () => {
    const { kind, draft } = parseScanReply(reply());
    expect(kind).toBe("document");
    expect(draft).toMatchObject({ title: "Electricity bill", amount: "1250000" });
  });

  it("passes on no fields for anything that is not a document", () => {
    expect(parseScanReply(reply({ verdict: "not_document" }))).toEqual({
      kind: "not_document",
    });
  });

  it("drops values the app could not save", () => {
    const { draft } = parseScanReply(
      reply({
        category: "pets",
        billingCycle: "weekly",
        dueDate: "2026-02-30",
        billingPeriodStart: "15/11/2026",
        amount: "1.250.000",
      }),
    );
    expect(draft).toMatchObject({
      category: "",
      billingCycle: "",
      dueDate: "",
      billingPeriodStart: "",
      amount: "",
    });
  });

  it("never treats a foreign amount as VND", () => {
    expect(parseScanReply(reply({ amount: "50", currency: "USD" })).draft.amount).toBe("");
  });

  it("asks for a new photo when no title can be read", () => {
    expect(parseScanReply(reply({ title: " " }))).toEqual({ kind: "unreadable" });
  });
});

describe("/api/ScanDocument", () => {
  it("sends the photos without any tools and returns the verdict", async () => {
    const calls = mockFetch(answer(reply()));
    const { status, payload } = await scan({ images: [IMAGE] });

    expect(status).toBe(200);
    expect(payload.kind).toBe("document");
    const sent = calls.find((call) => call.url.includes("anthropic.com")).body;
    expect(sent.tools).toBeUndefined();
    expect(sent.messages[0].content[0].source).toEqual({
      type: "base64",
      media_type: "image/jpeg",
      data: IMAGE.data,
    });
  });

  it("refuses a caller who is not signed in before calling Claude", async () => {
    const calls = mockFetch(answer(reply()));
    const { status } = await scan({ images: [IMAGE] }, "");
    expect(status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("refuses a signed-in caller with no household before calling Claude", async () => {
    const calls = mockFetch(answer(reply()), { fields: { householdId: { nullValue: null } } });
    const { status, payload } = await scan({ images: [IMAGE] });
    expect(status).toBe(403);
    expect(payload.code).toBe("no-household");
    expect(calls.some((call) => call.url.includes("anthropic.com"))).toBe(false);
  });

  it.each([
    ["no images", { images: [] }],
    ["too many images", { images: [IMAGE, IMAGE, IMAGE, IMAGE] }],
    ["another file type", { images: [{ mediaType: "application/pdf", data: "x" }] }],
  ])("rejects %s without calling Claude", async (_, body) => {
    const calls = mockFetch(answer(reply()));
    const { status } = await scan(body);
    expect(status).toBe(400);
    expect(calls.some((call) => call.url.includes("anthropic.com"))).toBe(false);
  });

  it("reports a safety refusal as its own error", async () => {
    mockFetch({ stop_reason: "refusal", content: [] });
    const { status, payload } = await scan({ images: [IMAGE] });
    expect(status).toBe(422);
    expect(payload.code).toBe("scan-refused");
  });
});
