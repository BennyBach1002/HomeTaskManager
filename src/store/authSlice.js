import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  user: null,
  status: "loading",
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuthLoading: (state) => {
      state.status = "loading";
      state.error = null;
    },
    setAuthUser: (state, action) => {
      const user = action.payload;
      state.user = user
        ? {
            uid: user.uid,
            email: user.email ?? null,
            role: user.role ?? "member",
            householdId: user.householdId ?? null,
            displayName: user.displayName ?? null,
            profilePicture: user.profilePicture ?? null,
            emailVerified: Boolean(user.emailVerified),
          }
        : null;
      state.status = state.user ? "authenticated" : "unauthenticated";
      state.error = null;
    },
    // After joinHouseholdWithInvite, so the app opens the household without a reload.
    joinedHousehold: (state, action) => {
      if (!state.user) return;
      state.user.householdId = action.payload;
      state.user.role = "member";
    },
    setEmailVerified: (state, action) => {
      if (state.user) state.user.emailVerified = Boolean(action.payload);
    },
    clearAuthUser: (state) => {
      state.user = null;
      state.status = "unauthenticated";
      state.error = null;
    },
    setAuthError: (state, action) => {
      state.status = "error";
      state.error = action.payload;
    },
    clearAuthError: (state) => {
      state.error = null;
      state.status = state.user ? "authenticated" : "unauthenticated";
    },
  },
});

export const {
  setAuthLoading,
  setAuthUser,
  joinedHousehold,
  setEmailVerified,
  clearAuthUser,
  setAuthError,
  clearAuthError,
} = authSlice.actions;

export const selectIsAdmin = (state) => state.auth.user?.role === "admin";

export const authReducer = authSlice.reducer;
