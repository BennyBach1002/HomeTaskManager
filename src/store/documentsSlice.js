import { createSlice } from "@reduxjs/toolkit";

// Mirrors the household's documents. A Firestore listener in App.jsx keeps it
// current, so every account sees a change as soon as it is saved.
const documentsSlice = createSlice({
  name: "documents",
  initialState: {
    items: [],
    loading: true,
    error: null,
  },
  reducers: {
    setDocuments: (state, action) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    setDocumentsLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setDocumentsError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearDocuments: (state) => {
      state.items = [];
      state.loading = true;
      state.error = null;
    },
  },
});

export const {
  setDocuments,
  setDocumentsLoading,
  setDocumentsError,
  clearDocuments,
} = documentsSlice.actions;

export const documentsReducer = documentsSlice.reducer;
