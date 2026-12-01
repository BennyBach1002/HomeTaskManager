import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  fetchAqaraSwitches,
  setAqaraSwitch,
} from "../services/smarthome/aqara";

const toError = (error) => ({ code: error.code ?? "unknown", message: error.message });

export const loadAqaraSwitches = createAsyncThunk(
  "aqara/loadSwitches",
  async (_, { rejectWithValue }) => {
    try {
      return await fetchAqaraSwitches();
    } catch (error) {
      return rejectWithValue(toError(error));
    }
  },
);

export const toggleAqaraSwitch = createAsyncThunk(
  "aqara/toggleSwitch",
  async ({ id, did, endpointId, on }, { rejectWithValue }) => {
    try {
      await setAqaraSwitch({ did, endpointId, on });
      return { id, on };
    } catch (error) {
      return rejectWithValue({ id, ...toError(error) });
    }
  },
);

// Sets several switches one at a time, so one failure never stops the rest.
// Returns one { id, on, item, ok, reason, message } per switch it got to. It stops
// when the signed-in account changes, or when `shouldStop` says so.
export const setSwitches = createAsyncThunk(
  "aqara/setSwitches",
  async ({ changes, shouldStop }, { getState, dispatch }) => {
    const uid = getState().auth?.user?.uid;
    const results = [];
    for (const { id, on } of changes) {
      if (getState().auth?.user?.uid !== uid || shouldStop?.()) break;
      const item = getState().aqara.switches.find((entry) => entry.id === id);
      if (!item) {
        results.push({ id, on, item: null, ok: false, reason: "unknown" });
        continue;
      }
      const { did, endpointId } = item;
      const result = await dispatch(toggleAqaraSwitch({ id, did, endpointId, on }));
      results.push({
        id,
        on,
        item,
        ok: !result.error,
        ...(result.error && { reason: "failed", message: result.payload?.message }),
      });
    }
    return results;
  },
);

const initialState = {
  switches: [],
  status: "idle",
  error: null,
  // The newest load. Answers from older loads are dropped, so one that started
  // before a sign-out can't put the previous account's switches back.
  requestId: null,
  pending: {},
  toggleErrors: {},
  // The running setSwitches call, kept here so it outlives the page that began it.
  batchId: null,
};

// Real Aqara switches, loaded from the server. `pending` holds ids being toggled and
// `toggleErrors` the last failed toggle per id, so one bad switch never blanks the list.
const aqaraSlice = createSlice({
  name: "aqara",
  initialState,
  reducers: {
    clearAqara: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadAqaraSwitches.pending, (state, action) => {
        state.status = "loading";
        state.error = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(loadAqaraSwitches.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.requestId) return;
        state.status = "succeeded";
        state.switches = action.payload;
        state.toggleErrors = {};
      })
      .addCase(loadAqaraSwitches.rejected, (state, action) => {
        if (action.meta.requestId !== state.requestId) return;
        state.status = "failed";
        state.error = action.payload ?? { code: "unknown" };
      })
      .addCase(setSwitches.pending, (state, action) => {
        state.batchId = action.meta.requestId;
      })
      .addCase(setSwitches.fulfilled, (state, action) => {
        if (action.meta.requestId === state.batchId) state.batchId = null;
      })
      .addCase(setSwitches.rejected, (state, action) => {
        if (action.meta.requestId === state.batchId) state.batchId = null;
      })
      .addCase(toggleAqaraSwitch.pending, (state, action) => {
        const { id } = action.meta.arg;
        state.pending[id] = true;
        delete state.toggleErrors[id];
      })
      .addCase(toggleAqaraSwitch.fulfilled, (state, action) => {
        const { id, on } = action.payload;
        delete state.pending[id];
        const item = state.switches.find((entry) => entry.id === id);
        if (item) item.on = on;
      })
      .addCase(toggleAqaraSwitch.rejected, (state, action) => {
        const { id } = action.meta.arg;
        delete state.pending[id];
        state.toggleErrors[id] = action.payload ?? { code: "unknown" };
      });
  },
});

export const { clearAqara } = aqaraSlice.actions;
export const aqaraReducer = aqaraSlice.reducer;
