import { createSlice } from "@reduxjs/toolkit";

const tasksSlice = createSlice({
  name: "tasks",
  initialState: {
    items: [],
    loading: true,
    error: null,
  },
  reducers: {
    toggleTaskStatus: (state, action) => {
      const task = state.items.find((item) => item.id === action.payload);
      if (!task) return;
      task.status = task.status === "completed" ? "pending" : "completed";
      task.checked = task.status === "completed";
    },
    addTask: (state, action) => {
      state.items.unshift(action.payload);
    },
    removeTask: (state, action) => {
      // Expects action.payload to be the task ID string
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
    setTasks: (state, action) => {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    setTasksLoading: (state) => {
      state.loading = true;
      state.error = null;
    },
    setTasksError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearTasks: (state) => {
      state.items = [];
      state.loading = true;
      state.error = null;
    },
  },
});

export const {
  toggleTaskStatus,
  addTask,
  removeTask,
  setTasks,
  setTasksLoading,
  setTasksError,
  clearTasks,
} = tasksSlice.actions;

export default tasksSlice.reducer;