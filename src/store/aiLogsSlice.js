import { createSlice } from "@reduxjs/toolkit";

const aiLogsSlice = createSlice({
  name: "aiLogs",
  initialState: {
    items: [],
    loading: true,
    error: null,
  },
  reducers: {
    setAiLogs: (state, action) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    setAiLogsLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setAiLogsError: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const { setAiLogs, setAiLogsLoading, setAiLogsError } =
  aiLogsSlice.actions;

export default aiLogsSlice.reducer;
