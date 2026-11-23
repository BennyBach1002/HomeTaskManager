import { configureStore } from "@reduxjs/toolkit";
import { themeReducer } from "./themeSlice";
import { tasksReducer } from "./tasksSlice";
import { authReducer } from "./authSlice";
import { documentsReducer } from "./documentsSlice";
import { membersReducer } from "./membersSlice";
import { notificationsReducer } from "./notificationsSlice";
import { expensesReducer } from "./expensesSlice";
import { aqaraReducer } from "./aqaraSlice";
import { metersReducer } from "./metersSlice";
import { chatReducer } from "./chatSlice";

export const store = configureStore({
  reducer: {
    theme: themeReducer,
    tasks: tasksReducer,
    auth: authReducer,
    documents: documentsReducer,
    members: membersReducer,
    notifications: notificationsReducer,
    expenses: expensesReducer,
    aqara: aqaraReducer,
    meters: metersReducer,
    chat: chatReducer,
  },
});
