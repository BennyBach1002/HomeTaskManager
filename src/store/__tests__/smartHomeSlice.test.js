import { describe, expect, it } from "vitest";
import { smartHomeReducer as reducer, runScene, toggleDevice, updateDevice } from "../smartHomeSlice";

const initial = reducer(undefined, { type: "@@init" });
const find = (state, id) => state.devices.find((d) => d.id === id);

describe("smartHome slice", () => {
  it("starts with the mock devices and no scene", () => {
    expect(initial.devices.length).toBeGreaterThan(0);
    expect(initial.activeScene).toBeNull();
  });

  it("toggleDevice flips a device and clears the active scene", () => {
    const withScene = reducer(initial, runScene("lights-off"));
    const state = reducer(withScene, toggleDevice("living-tv"));
    expect(find(state, "living-tv").on).toBe(true);
    expect(state.activeScene).toBeNull();
  });

  it("toggleDevice ignores offline and unknown devices", () => {
    expect(find(reducer(initial, toggleDevice("garden-lights")), "garden-lights").on).toBe(false);
    expect(reducer(initial, toggleDevice("nope"))).toEqual(initial);
  });

  it("updateDevice merges changes", () => {
    const state = reducer(initial, updateDevice({ id: "living-ac", changes: { temperature: 22 } }));
    expect(find(state, "living-ac")).toMatchObject({ on: true, temperature: 22 });
  });

  it("updateDevice ignores offline devices", () => {
    const state = reducer(initial, updateDevice({ id: "garden-lights", changes: { brightness: 10 } }));
    expect(find(state, "garden-lights").brightness).toBe(100);
  });

  it("runScene applies the scene and remembers it", () => {
    const state = reducer(initial, runScene("lights-off"));
    expect(state.activeScene).toBe("lights-off");
    expect(find(state, "living-light").on).toBe(false);
  });
});
