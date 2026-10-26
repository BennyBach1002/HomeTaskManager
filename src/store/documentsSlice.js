import { createSlice } from "@reduxjs/toolkit";

// Firestore is fetched once per household; mutations update this cached list.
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
    addDocument: (state, action) => {
      state.items = [
        action.payload,
        ...state.items.filter((item) => item.id !== action.payload.id),
      ];
    },
    // Expects { id, changes } and merges the changed fields into the cached document.
    patchDocument: (state, action) => {
      const { id, changes } = action.payload;
      const document = state.items.find((item) => item.id === id);
      if (document) Object.assign(document, changes);
    },
    removeDocument: (state, action) => {
      // Expects action.payload to be the document ID string (e.g., dispatch(removeDocument(documentId)))
      state.items = state.items.filter((item) => item.id !== action.payload);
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
  addDocument,
  patchDocument,
  removeDocument,
  setDocumentsError,
  clearDocuments,
} = documentsSlice.actions;

export default documentsSlice.reducer;
