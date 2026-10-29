import { describe, expect, it } from "vitest";
import {
  DEVICE_TYPES,
  SMART_ROOMS,
  SMART_SCENES,
  applyScene,
  countDevicesOn,
  getDeviceType,
  getRoom,
} from "../devices";

const devices = [
  { id: "living-light", type: "light", on: false, brightness: 10 },
  { id: "living-ac", type: "ac", on: false, temperature: 20 },
  { id: "living-tv", type: "tv", on: true },
  { id: "bedroom-lamp", type: "light", on: true, brightness: 90 },
  { id: "front-door", type: "lock", on: false },
  { id: "garden", type: "light", on: true, offline: true },
];
const byId = (list, id) => list.find((d) => d.id === id);

describe("rooms and device types", () => {
  it("getRoom falls back to the first room", () => {
    expect(getRoom("kitchen").id).toBe("kitchen");
    expect(getRoom("nope")).toBe(SMART_ROOMS[0]);
  });

  it("getDeviceType falls back to plug", () => {
    expect(getDeviceType("lock")).toBe(DEVICE_TYPES.lock);
    expect(getDeviceType("toaster")).toBe(DEVICE_TYPES.plug);
  });
});

describe("applyScene", () => {
  it("returns the same list for an unknown scene", () => {
    expect(applyScene(devices, "nope")).toBe(devices);
  });

  it("'home' turns on the living room light and AC only", () => {
    const result = applyScene(devices, "home");
    expect(byId(result, "living-light")).toMatchObject({ on: true, brightness: 80 });
    expect(byId(result, "living-ac")).toMatchObject({ on: true, temperature: 25 });
    expect(byId(result, "living-tv")).toBe(byId(devices, "living-tv"));
  });

  it("'away' switches off lights and comfort devices and secures locks", () => {
    const result = applyScene(devices, "away");
    expect(byId(result, "living-tv").on).toBe(false);
    expect(byId(result, "bedroom-lamp").on).toBe(false);
    expect(byId(result, "front-door").on).toBe(true);
  });

  it("'night' dims the bedroom lamp and turns off other lights", () => {
    const result = applyScene(devices, "night");
    expect(byId(result, "bedroom-lamp")).toMatchObject({ on: true, brightness: 20 });
    expect(byId(result, "living-light").on).toBe(false);
  });

  it("'lights-off' only touches lights", () => {
    const result = applyScene(devices, "lights-off");
    expect(byId(result, "living-tv").on).toBe(true);
    expect(byId(result, "bedroom-lamp").on).toBe(false);
  });

  it("never changes offline devices and does not mutate the input", () => {
    const result = applyScene(devices, "lights-off");
    expect(byId(result, "garden").on).toBe(true);
    expect(byId(devices, "bedroom-lamp").on).toBe(true);
  });

  it("every scene has an id, label and icon", () => {
    SMART_SCENES.forEach((s) => expect(s).toMatchObject({ id: expect.any(String), label: expect.any(String), icon: expect.any(String) }));
  });
});

describe("countDevicesOn", () => {
  it("counts devices that are on, skipping offline ones", () => {
    expect(countDevicesOn(devices)).toBe(2);
    expect(countDevicesOn([])).toBe(0);
  });
});
