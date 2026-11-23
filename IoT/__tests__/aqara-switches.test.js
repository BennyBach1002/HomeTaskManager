import { describe, expect, it } from "vitest";
import { createSwitchService } from "../aqara-switches.mjs";

const endpoint = (endpointId) => ({
  endpointId,
  functions: [{ functionCode: "Output", traits: [{ traitCode: "OnOff" }] }],
});

// A fake Aqara client. `names` and `rooms` map "did:endpointId" to the channel name and the channel's
// room name. `positions` is the account layout: its homes and the rooms inside each home.
function fakeClient({
  devices,
  models,
  names = {},
  rooms = {},
  positions = { homes: [], rooms: {} },
  failNames = false,
  failPositions = false,
}) {
  const calls = [];
  const call = async (intent, data) => {
    calls.push({ intent, data });
    if (intent === "query.device.info") return { data: devices };
    if (intent === "query.position.info") {
      if (failPositions) throw Object.assign(new Error("Params error"), { code: 302 });
      return { data: data.parentPositionId ? (positions.rooms[data.parentPositionId] ?? []) : positions.homes };
    }
    if (intent === "spec.query.qlinkmodel.config") {
      return { data: Object.fromEntries(data.models.map((m) => [m, { endpoints: models[m] ?? [] }])) };
    }
    if (intent === "spec.query.trait") {
      const rows = [];
      for (const t of data.traits) {
        if (t.functionCode === "Output") rows.push({ ...t, value: true });
        if (t.functionCode === "EndpointLabel") {
          if (failNames) throw Object.assign(new Error("Params error"), { code: 302 });
          const source = t.traitCode === "EndpointRoomName" ? rooms : names;
          const value = source[`${t.deviceId}:${t.endpointId}`];
          if (value !== undefined) rows.push({ ...t, value });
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

  it("uses the channel's own room name when the device has no known room", async () => {
    const client = fakeClient({
      devices: [twoChannelDevice, { did: "d2", model: "one", deviceName: "Hub", state: 1 }],
      models: { two: [endpoint(2), endpoint(3)], one: [endpoint(2)] },
      rooms: { "d1:2": "Bang", "d1:3": " Bang " },
    });
    const switches = await createSwitchService(client).listSwitches(store);

    expect(switches.map((s) => [s.did, s.room])).toEqual([
      ["d1", "Bang"],
      ["d1", "Bang"],
      ["d2", null],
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
    expect(switches.map((s) => [s.on, s.label, s.room])).toEqual([
      [true, null, null],
      [true, null, null],
    ]);
  });

  it("reads on/off, names, rooms and power in one trait call", async () => {
    const base = fakeClient({
      devices: [twoChannelDevice],
      models: { two: [{ ...endpoint(2), functions: [...endpoint(2).functions, { functionCode: "EnergyManagement", traits: [{ traitCode: "CurrentPower" }] }] }, endpoint(3)] },
      names: { "d1:2": "Đèn phòng" },
    });
    const client = {
      ...base,
      call: async (intent, data, token) => {
        const result = await base.call(intent, data, token);
        if (intent === "spec.query.trait") {
          for (const t of data.traits) {
            if (t.functionCode === "EnergyManagement") {
              result.data.push({ ...t, value: t.traitCode === "CurrentPower" ? 12.4 : 5230 });
            }
          }
        }
        return result;
      },
    };
    const switches = await createSwitchService(client).listSwitches(store);

    const traitCalls = base.calls.filter((c) => c.intent === "spec.query.trait");
    expect(traitCalls).toHaveLength(1);
    expect(switches.map((s) => [s.on, s.label, s.currentPower, s.cumulativeEnergy])).toEqual([
      [true, "Đèn phòng", 12.4, 5230],
      [true, null, 12.4, 5230],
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

describe("listSwitches rooms", () => {
  const positions = {
    homes: [{ positionId: "h1", positionName: "My Home" }],
    rooms: {
      h1: [
        { positionId: "r1", positionName: "Khách" },
        { positionId: "r2", positionName: "Nicky" },
      ],
    },
  };
  const device = (did, positionId) => ({ did, model: "one", deviceName: did, state: 1, positionId });
  const models = { one: [endpoint(2)] };

  it("takes the room from the position the device is in", async () => {
    const client = fakeClient({
      devices: [device("d1", "r1"), device("d2", "r2")],
      models,
      positions,
    });
    const switches = await createSwitchService(client).listSwitches(store);

    expect(switches.map((s) => s.room)).toEqual(["Khách", "Nicky"]);
  });

  it("prefers the device's room over the channel's own room name", async () => {
    const client = fakeClient({
      devices: [device("d1", "r1")],
      models,
      positions,
      rooms: { "d1:2": "Somewhere else" },
    });
    const [item] = await createSwitchService(client).listSwitches(store);

    expect(item.room).toBe("Khách");
  });

  it("does not treat a home as a room", async () => {
    const client = fakeClient({ devices: [device("d1", "h1")], models, positions });
    const [item] = await createSwitchService(client).listSwitches(store);

    expect(item.room).toBeNull();
  });

  it("falls back to the channel's room name when the device's position is unknown", async () => {
    const client = fakeClient({
      devices: [device("d1", "unknown")],
      models,
      positions,
      rooms: { "d1:2": "Bang" },
    });
    const [item] = await createSwitchService(client).listSwitches(store);

    expect(item.room).toBe("Bang");
  });

  it("still returns the switches when the room lookup fails", async () => {
    const client = fakeClient({
      devices: [device("d1", "r1")],
      models,
      positions,
      failPositions: true,
      rooms: { "d1:2": "Bang" },
    });
    const switches = await createSwitchService(client).listSwitches(store);

    expect(switches).toHaveLength(1);
    expect(switches[0].room).toBe("Bang");
  });

  it("asks for the rooms once within the cache time", async () => {
    const client = fakeClient({ devices: [device("d1", "r1")], models, positions });
    const service = createSwitchService(client);
    await service.listSwitches(store);
    await service.listSwitches(store);

    // One call for the homes and one for the rooms of the single home.
    expect(client.calls.filter((c) => c.intent === "query.position.info")).toHaveLength(2);
  });
});
