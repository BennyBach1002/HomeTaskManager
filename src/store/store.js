import { configureStore } from "@reduxjs/toolkit";
import themeReducer from "./themeSlice";
import tasksReducer from "./tasksSlice";
import authReducer from "./authSlice";
import documentsReducer from "./documentsSlice";
import membersReducer from "./membersSlice";

export const store = configureStore({
  reducer: {
    theme: themeReducer,
    tasks: tasksReducer,
    auth: authReducer,
    documents: documentsReducer,
    members: membersReducer,
  },
});
