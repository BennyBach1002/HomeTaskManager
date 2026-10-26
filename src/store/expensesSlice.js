import { createSlice } from "@reduxjs/toolkit";

// Filled by the observeExpenses listener in App, newest payment first.
const expensesSlice = createSlice({
  name: "expenses",
  initialState: {
    items: [],
    loading: true,
    error: null,
  },
  reducers: {
    setExpenses: (state, action) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    setExpensesLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setExpensesError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearExpenses: (state) => {
      state.items = [];
      state.loading = true;
      state.error = null;
    },
  },
});

export const {
  setExpenses,
  setExpensesLoading,
  setExpensesError,
  clearExpenses,
} = expensesSlice.actions;

export const expensesReducer = expensesSlice.reducer;
