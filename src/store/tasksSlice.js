import { createSlice } from "@reduxjs/toolkit";

const tasksSlice = createSlice({
  name: "tasks",
  initialState: {
    items: [],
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
    setTasks: (state, action) => {
      state.items = action.payload;
    },
  },
});

export const { toggleTaskStatus, addTask, setTasks } = tasksSlice.actions;
export default tasksSlice.reducer;
