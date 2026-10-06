import { createSlice } from "@reduxjs/toolkit";
import { documents as initialDocuments } from "../data/dummyData";

const documentsSlice = createSlice({
  name: "documents",
  initialState: {
    items: initialDocuments,
  },
  reducers: {
    addDocument: (state, action) => {
      state.items.unshift(action.payload);
    },
  },
});

export const { addDocument } = documentsSlice.actions;
export default documentsSlice.reducer;
