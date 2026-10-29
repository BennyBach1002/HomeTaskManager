import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { sendMessage } from "../services/ai/chatService";

// Ask the AI service to answer the current conversation.
export const requestChatReply = createAsyncThunk(
  "chat/requestReply",
  async (_, { getState }) => {
    const messages = getState().chat.messages.map(({ role, content }) => ({
      role,
      content,
    }));
    return sendMessage(messages);
  },
);

let nextMessageId = 1;
const createMessage = (role, content) => ({
  id: `chat-${Date.now()}-${nextMessageId++}`,
  role,
  content,
  createdAt: new Date().toISOString(),
});

const chatSlice = createSlice({
  name: "chat",
  initialState: {
    messages: [],
    status: "idle", // idle | sending | error
    error: null,
  },
  reducers: {
    addUserMessage: (state, action) => {
      state.messages.push(createMessage("user", action.payload));
    },
    clearChat: (state) => {
      state.messages = [];
      state.status = "idle";
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(requestChatReply.pending, (state) => {
        state.status = "sending";
        state.error = null;
      })
      .addCase(requestChatReply.fulfilled, (state, action) => {
        state.status = "idle";
        state.messages.push(
          createMessage(action.payload.role, action.payload.content),
        );
      })
      .addCase(requestChatReply.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message || "Unknown error";
      });
  },
});

export const { addUserMessage, clearChat } = chatSlice.actions;

export const chatReducer = chatSlice.reducer;
