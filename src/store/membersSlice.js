import { createSlice } from "@reduxjs/toolkit";

const membersSlice = createSlice({
  name: "members",
  initialState: { byId: {} },
  reducers: {
    setMembers: (state, action) => {
      state.byId = Object.fromEntries(action.payload.map((m) => [m.id, m]));
    },
    clearMembers: (state) => {
      state.byId = {};
    },
  },
});

export const { setMembers, clearMembers } = membersSlice.actions;
export default membersSlice.reducer;
