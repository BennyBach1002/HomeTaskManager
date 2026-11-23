import { createSlice } from "@reduxjs/toolkit";

const membersSlice = createSlice({
  name: "members",
  initialState: { byId: {}, loading: true, error: null },
  reducers: {
    setMembers: (state, action) => {
      state.byId = Object.fromEntries(action.payload.map((m) => [m.id, m]));
      state.loading = false;
      state.error = null;
    },
    setMembersLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setMembersError: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    clearMembers: (state) => {
      state.byId = {};
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setMembers,
  setMembersLoading,
  setMembersError,
  clearMembers,
} = membersSlice.actions;
export const membersReducer = membersSlice.reducer;
