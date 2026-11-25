import { createSlice } from "@reduxjs/toolkit";

import { THEMES } from "../data/appPreferences.js";

function getInitialTheme() {
  try {
    const savedTheme = window.localStorage.getItem("app-theme");
    return THEMES.includes(savedTheme) ? savedTheme : "black";
  } catch (error) {
    console.error("Could not read saved app theme:", error);
    return "black";
  }
}

const initialState = {
  mode: getInitialTheme(),
};

const themeSlice = createSlice({
  name: "theme",
  initialState,
  reducers: {
    setTheme: (state, action) => {
      state.mode = action.payload;
    },
    toggleTheme: (state) => {
      state.mode = state.mode === "light" ? "dark" : "light";
    },
  },
});

export const { setTheme, toggleTheme } = themeSlice.actions;
export const themeReducer = themeSlice.reducer;
