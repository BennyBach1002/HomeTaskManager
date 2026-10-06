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
            displayName: user.displayName ?? null,
            photoURL: user.photoURL ?? null,
            emailVerified: Boolean(user.emailVerified),
          }
        : null;
      state.status = state.user ? "authenticated" : "unauthenticated";
      state.error = null;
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
  clearAuthUser,
  setAuthError,
  clearAuthError,
} = authSlice.actions;

export default authSlice.reducer;
