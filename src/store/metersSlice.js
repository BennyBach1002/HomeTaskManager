import { createSlice } from "@reduxjs/toolkit";

// Filled by the observeMeterReadings listener in App, oldest reading first.
const metersSlice = createSlice({
  name: "meters",
  initialState: {
    items: [],
    loading: true,
    error: null,
  },
  reducers: {
    setMeterReadings: (state, action) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    setMeterReadingsLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setMeterReadingsError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearMeterReadings: (state) => {
      state.items = [];
      state.loading = true;
      state.error = null;
    },
  },
});

export const {
  setMeterReadings,
  setMeterReadingsLoading,
  setMeterReadingsError,
  clearMeterReadings,
} = metersSlice.actions;

export const metersReducer = metersSlice.reducer;
