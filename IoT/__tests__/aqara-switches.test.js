import { describe, expect, it } from "vitest";
import { createSwitchService } from "../aqara-switches.mjs";

const endpoint = (endpointId) => ({
  endpointId,
  functions: [{ functionCode: "Output", traits: [{ traitCode: "OnOff" }] }],
});

// A fake Aqara client. `names` maps "did:endpointId" to the name set in the Aqara app.
function fakeClient({ devices, models, names = {}, failNames = false }) {
  const calls = [];
  const call = async (intent, data) => {
    calls.push({ intent, data });
    if (intent === "query.device.info") return { data: devices };
    if (intent === "spec.query.qlinkmodel.config") {
      return { data: Object.fromEntries(data.models.map((m) => [m, { endpoints: models[m] ?? [] }])) };
    }
    if (intent === "spec.query.trait") {
      const rows = [];
      for (const t of data.traits) {
        if (t.functionCode === "Output") rows.push({ ...t, value: true });
        if (t.functionCode === "EndpointLabel") {
          if (failNames) throw Object.assign(new Error("Params error"), { code: 302 });
          const name = names[`${t.deviceId}:${t.endpointId}`];
          if (name !== undefined) rows.push({ ...t, value: name });
        }
      }
      return { data: rows };
    }
    throw new Error(`unexpected intent ${intent}`);
  };
  return { call, calls };
}

const store = {
  read: async () => ({ accessToken: "access", refreshToken: null, expiresAt: Date.now() + 1e12 }),
  save: async (result, previous) => ({ ...previous, ...result }),
  missing: () => "no session",
};

const twoChannelDevice = { did: "d1", model: "two", deviceName: "Nhóm đèn Bang", state: 1 };

describe("listSwitches channel names", () => {
  it("returns each channel's name from the Aqara app and keeps the device name", async () => {
    const client = fakeClient({
      devices: [twoChannelDevice],
      models: { two: [endpoint(2), endpoint(3)] },
      names: { "d1:2": "  Đèn phòng ", "d1:3": "Lower Button" },
    });
    const switches = await createSwitchService(client).listSwitches(store);

    expect(switches.map((s) => [s.name, s.channel, s.label])).toEqual([
      ["Nhóm đèn Bang", 1, "Đèn phòng"],
      ["Nhóm đèn Bang", 2, "Lower Button"],
    ]);
  });

  it("leaves label null when Aqara returns no name or a blank one", async () => {
    const client = fakeClient({
      devices: [twoChannelDevice],
      models: { two: [endpoint(2), endpoint(3)] },
      names: { "d1:3": "   " },
    });
    const switches = await createSwitchService(client).listSwitches(store);

    expect(switches.map((s) => s.label)).toEqual([null, null]);
  });

  it("still returns the switches when reading the names fails", async () => {
    const client = fakeClient({
      devices: [twoChannelDevice],
      models: { two: [endpoint(2), endpoint(3)] },
      failNames: true,
    });
    const switches = await createSwitchService(client).listSwitches(store);

    expect(switches).toHaveLength(2);
    expect(switches.map((s) => [s.on, s.label])).toEqual([
      [true, null],
      [true, null],
    ]);
  });

  it("asks for at most 50 traits per request", async () => {
    const devices = Array.from({ length: 60 }, (_, i) => ({
      did: `d${i}`,
      model: "one",
      deviceName: `Switch ${i}`,
      state: 1,
    }));
    const client = fakeClient({ devices, models: { one: [endpoint(2)] } });
    const switches = await createSwitchService(client).listSwitches(store);

    const sizes = client.calls.filter((c) => c.intent === "spec.query.trait").map((c) => c.data.traits.length);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(50);
    expect(switches).toHaveLength(60);
    expect(switches.every((s) => s.on === true)).toBe(true);
  });
});
