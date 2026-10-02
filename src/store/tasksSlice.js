import { createSlice } from '@reduxjs/toolkit';
import { taskItems as initialTasks } from '../data/dummyData';

const tasksSlice = createSlice({
  name: 'tasks',
  initialState: {
    items: initialTasks,
  },
  reducers: {
    toggleTaskStatus: (state, action) => {
      const task = state.items.find((item) => item.id === action.payload);
      if (!task) return;
      task.status = task.status === 'completed' ? 'pending' : 'completed';
      task.checked = task.status === 'completed';
    },
    setTasks: (state, action) => {
      state.items = action.payload;
    },
  },
});

export const { toggleTaskStatus, setTasks } = tasksSlice.actions;
export default tasksSlice.reducer;
