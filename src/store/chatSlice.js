import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { sendMessage } from "../services/ai/chatService";
import { buildChatContext } from "../services/ai/chatContext";
import { createTask } from "../services/firebase/tasks";
import { loadAqaraSwitches, toggleAqaraSwitch } from "./aqaraSlice";

// Ask the AI service to answer the current conversation.
export const requestChatReply = createAsyncThunk(
  "chat/requestReply",
  async (_, { getState, dispatch }) => {
    // The assistant needs the switch list to know what it can toggle.
    if (getState().aqara.status === "idle") {
      await dispatch(loadAqaraSwitches());
    }
    const state = getState();
    return sendMessage(state.chat.messages, buildChatContext(state));
  },
);

async function runSetSwitches({ changes = [] }, { getState, dispatch }) {
  const lines = [];
  let failed = 0;
  for (const { id, on } of changes) {
    const target = getState().aqara.switches.find((item) => item.id === id);
    if (!target) {
      failed += 1;
      lines.push(`${id}: unknown switch`);
      continue;
    }
    const result = await dispatch(
      toggleAqaraSwitch({
        id,
        did: target.did,
        endpointId: target.endpointId,
        on: Boolean(on),
      }),
    );
    if (result.error) {
      failed += 1;
      lines.push(`${target.name}: failed (${result.payload?.message ?? "error"})`);
    } else {
      lines.push(`${target.name}: turned ${on ? "on" : "off"}`);
    }
  }
  return { content: lines.join("\n"), isError: failed === changes.length };
}

async function runCreateTask(input, { getState }) {
  const { auth, members } = getState();
  const title = String(input.title ?? "").trim();
  if (!title) return { content: "A task title is required.", isError: true };
  const dueDate = input.dueDate ? new Date(`${input.dueDate}T00:00`) : null;
  if (dueDate && Number.isNaN(dueDate.getTime())) {
    return { content: "dueDate must be YYYY-MM-DD.", isError: true };
  }
  const assignedTo = members.byId[input.assigneeId] ? input.assigneeId : null;
  await createTask({
    householdId: auth.user.householdId,
    title,
    description: input.description ?? "",
    category: input.category ?? "",
    status: "pending",
    assignedTo,
    createdBy: auth.user.uid,
    dueDate,
  });
  return { content: `Task "${title}" created.`, isError: false };
}

const ACTION_RUNNERS = {
  set_switches: runSetSwitches,
  create_task: runCreateTask,
};

// Runs (or declines) the actions the assistant asked for, hands the results back
// to it and asks for the follow-up reply.
export const resolveChatActions = createAsyncThunk(
  "chat/resolveActions",
  async (approved, thunkApi) => {
    const { dispatch, getState } = thunkApi;
    const results = [];
    for (const toolUse of getState().chat.pendingActions) {
      let result;
      if (!approved) {
        result = { content: "The user declined this action.", isError: true };
      } else {
        try {
          const run = ACTION_RUNNERS[toolUse.name];
          result = run
            ? await run(toolUse.input ?? {}, thunkApi)
            : { content: `Unknown tool ${toolUse.name}.`, isError: true };
        } catch (err) {
          result = { content: err.message || "Action failed.", isError: true };
        }
      }
      results.push({ toolUseId: toolUse.id, ...result });
    }
    dispatch(addToolResults(results));
    await dispatch(requestChatReply());
  },
);

let nextMessageId = 1;
const createMessage = (role, content, extra) => ({
  id: `chat-${Date.now()}-${nextMessageId++}`,
  role,
  content,
  createdAt: new Date().toISOString(),
  ...extra,
});

const chatSlice = createSlice({
  name: "chat",
  initialState: {
    messages: [],
    pendingActions: [], // tool calls waiting for the user's confirmation
    resolving: false,
    status: "idle", // idle | sending | error
    error: null,
  },
  reducers: {
    addUserMessage: (state, action) => {
      state.messages.push(createMessage("user", action.payload));
    },
    // Hidden turn that answers the assistant's tool calls.
    addToolResults: (state, action) => {
      state.messages.push(
        createMessage("user", "", { toolResults: action.payload, hidden: true }),
      );
      state.pendingActions = [];
    },
    clearChat: (state) => {
      state.messages = [];
      state.pendingActions = [];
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
        const { role, content, blocks, toolUses } = action.payload;
        state.status = "idle";
        state.messages.push(createMessage(role, content, { blocks }));
        state.pendingActions = toolUses ?? [];
      })
      .addCase(requestChatReply.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message || "Unknown error";
      })
      .addCase(resolveChatActions.pending, (state) => {
        state.resolving = true;
      })
      .addCase(resolveChatActions.fulfilled, (state) => {
        state.resolving = false;
      })
      .addCase(resolveChatActions.rejected, (state) => {
        state.resolving = false;
      });
  },
});

export const { addUserMessage, addToolResults, clearChat } = chatSlice.actions;

export const chatReducer = chatSlice.reducer;
