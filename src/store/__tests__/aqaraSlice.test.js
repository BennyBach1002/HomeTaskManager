import { configureStore } from "@reduxjs/toolkit";
import { describe, expect, it, vi } from "vitest";

// Never touch real switches.
vi.mock("../../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(),
  setAqaraSwitch: vi.fn(),
}));

import {
  fetchAqaraSwitches,
  setAqaraSwitch,
} from "../../services/smarthome/aqara";
import { aqaraReducer, loadAqaraSwitches, setSwitches } from "../aqaraSlice";
import { authReducer, setAuthUser } from "../authSlice";

describe("setSwitches", () => {
  it("stops when the signed-in account changes", async () => {
    const store = configureStore({
      reducer: { auth: authReducer, aqara: aqaraReducer },
    });
    store.dispatch(setAuthUser({ uid: "u1" }));
    vi.mocked(fetchAqaraSwitches).mockResolvedValue(
      ["a", "b"].map((did) => ({ id: `${did}:1`, did, endpointId: 1 })),
    );
    await store.dispatch(loadAqaraSwitches());
    vi.mocked(setAqaraSwitch).mockImplementationOnce(async () => {
      store.dispatch(setAuthUser({ uid: "u2" }));
    });

    const results = await store
      .dispatch(
        setSwitches({
          changes: [
            { id: "a:1", on: true },
            { id: "b:1", on: true },
          ],
        }),
      )
      .unwrap();

    expect(setAqaraSwitch).toHaveBeenCalledOnce();
    expect(results).toHaveLength(1);
    expect(store.getState().aqara.batchId).toBeNull();
  });
});
