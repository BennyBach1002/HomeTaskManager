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

// Real Aqara switches, loaded from the server. `pending` holds ids being toggled and
// `toggleErrors` the last failed toggle per id, so one bad switch never blanks the list.
const aqaraSlice = createSlice({
  name: "aqara",
  initialState: {
    switches: [],
    status: "idle",
    error: null,
    pending: {},
    toggleErrors: {},
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadAqaraSwitches.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(loadAqaraSwitches.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.switches = action.payload;
        state.toggleErrors = {};
      })
      .addCase(loadAqaraSwitches.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload ?? { code: "unknown" };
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

export const aqaraReducer = aqaraSlice.reducer;
