import { createSlice } from "@reduxjs/toolkit";

const notificationsSlice = createSlice({
  name: "notifications",
  initialState: {
    items: [],
    loading: true,
    error: null,
  },
  reducers: {
    setNotifications: (state, action) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    setNotificationsLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setNotificationsError: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    clearNotifications: (state) => {
      state.items = [];
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setNotifications,
  setNotificationsLoading,
  setNotificationsError,
  clearNotifications,
} = notificationsSlice.actions;

export const notificationsReducer = notificationsSlice.reducer;
