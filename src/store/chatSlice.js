import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { sendMessage } from "../services/ai/chatService";
import { buildChatContext } from "../services/ai/chatContext";
import { isReadTool, runReadTool } from "../services/ai/queryTools";
import { taskUpdateDenial } from "../services/ai/taskPermissions";
import { DOCUMENT_CATEGORIES } from "../services/documents/categories";
import { createDocument, deleteDocument } from "../services/firebase/documents";
import { createTask, deleteTask, updateTask } from "../services/firebase/tasks";
import { switchTitle } from "../services/smarthome/rooms";
import { selectIsAdmin } from "./authSlice";
import { i18n } from "../i18n.js";
import { LANGUAGES, LANGUAGE_NAMES, THEMES } from "../data/appPreferences.js";
import { loadAqaraSwitches, toggleAqaraSwitch } from "./aqaraSlice";
import { setTheme } from "./themeSlice";

// How many times in a row the assistant may search before it has to answer.
export const MAX_SEARCH_ROUNDS = 5;

const searchLimitResult = {
  content: "Search limit reached. Answer with what you already have.",
  isError: true,
};

// Tells whether the chat was cleared (Clear button, sign-out, other account)
// since this was called. Work started before that must not carry on.
function watchForClear(getState) {
  const { conversation } = getState().chat;
  return () => getState().chat.conversation !== conversation;
}

// Ask the AI service to answer the current conversation. Searches run here at once;
// the reply that is returned asks only for changes, or for nothing.
export const requestChatReply = createAsyncThunk(
  "chat/requestReply",
  async (_, { getState, dispatch }) => {
    const cleared = watchForClear(getState);
    // The assistant needs the switch list to know what it can toggle. App may
    // still be loading it, so wait for a load of our own in that case too.
    if (["idle", "loading"].includes(getState().aqara.status)) {
      await dispatch(loadAqaraSwitches());
    }
    if (cleared()) return null;
    // One round past the limit gets an error back, so the assistant can still answer.
    for (let round = 1; round <= MAX_SEARCH_ROUNDS + 1; round += 1) {
      const state = getState();
      let reply;
      try {
        reply = await sendMessage(state.chat.messages, buildChatContext(state));
      } catch (error) {
        if (cleared()) return null;
        throw error;
      }
      if (cleared()) return null;
      const toolUses = reply.toolUses ?? [];
      const searches = toolUses.filter((use) => isReadTool(use.name));
      if (searches.length === 0) return reply;

      const readResults = searches.map((use) => ({
        toolUseId: use.id,
        ...(round > MAX_SEARCH_ROUNDS
          ? searchLimitResult
          : runReadTool(use.name, use.input, getState())),
      }));
      const changes = toolUses.filter((use) => !isReadTool(use.name));
      // The search results go back together with the results of the changes.
      if (changes.length) return { ...reply, toolUses: changes, readResults };
      dispatch(addSearchRound({ reply, results: readResults }));
    }
    return { role: "assistant", content: i18n.t("chat.searchLimit"), blocks: [], toolUses: [] };
  },
);

async function runSetSwitches({ changes = [] }, { getState, dispatch, cleared }) {
  const lines = [];
  let failed = 0;
  for (const { id, on } of changes) {
    if (cleared()) break;
    const target = getState().aqara.switches.find((item) => item.id === id);
    if (!target) {
      failed += 1;
      lines.push(`${id}: unknown switch`);
      continue;
    }
    const name = switchTitle(target, i18n.t.bind(i18n));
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
      lines.push(`${name}: failed (${result.payload?.message ?? "error"})`);
    } else {
      lines.push(`${name}: turned ${on ? "on" : "off"}`);
    }
  }
  return { content: lines.join("\n"), isError: failed === changes.length };
}

// Same rule as the buttons: the app only shows these to admins.
const adminOnly = (what) => ({
  content: `Only an admin can ${what}. Tell the user to ask an admin.`,
  isError: true,
});
const fail = (content) => ({ content, isError: true });
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

async function runCreateTask(input, { getState }) {
  if (!selectIsAdmin(getState())) return adminOnly("add tasks");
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

async function runUpdateTask(input, { getState }) {
  const state = getState();
  const task = state.tasks.items.find((item) => item.id === input.id);
  if (!task) return fail(`Task ${input.id} was not found.`);

  const updates = {};
  if (input.title !== undefined) {
    const title = String(input.title).trim();
    if (!title) return fail("A task title cannot be empty.");
    updates.title = title;
  }
  if (input.description !== undefined) updates.description = String(input.description);
  if (input.category !== undefined) updates.category = String(input.category).trim();
  if (input.dueDate !== undefined) {
    if (input.dueDate === null || input.dueDate === "") {
      updates.dueDate = null;
    } else if (DATE_ONLY.test(input.dueDate)) {
      // Local midnight, so the saved date does not shift across timezones.
      updates.dueDate = new Date(`${input.dueDate}T00:00`);
    } else {
      return fail("dueDate must be YYYY-MM-DD.");
    }
  }
  if (input.estimatedCost !== undefined) {
    const cost = input.estimatedCost === null ? null : Number(input.estimatedCost);
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
      return fail("estimatedCost must be a positive number in VND.");
    }
    updates.estimatedCost = cost === null ? null : Math.round(cost);
  }
  if (input.assigneeId !== undefined) {
    if (input.assigneeId !== null && !state.members.byId[input.assigneeId]) {
      return fail(`Member ${input.assigneeId} was not found.`);
    }
    updates.assignedTo = input.assigneeId;
  }
  if (input.status !== undefined) {
    if (!["pending", "completed"].includes(input.status)) {
      return fail('status must be "pending" or "completed".');
    }
    updates.status = input.status;
  }
  if (Object.keys(updates).length === 0) return fail("No changes were given.");

  const denial = taskUpdateDenial({
    task,
    updates,
    uid: state.auth.user?.uid,
    isAdmin: selectIsAdmin(state),
  });
  if (denial) return fail(denial);

  await updateTask(task.id, updates);
  return { content: `Task "${task.title}" updated.`, isError: false };
}

async function runDeleteTask({ id }, { getState }) {
  const state = getState();
  if (!selectIsAdmin(state)) return adminOnly("delete tasks");
  const task = state.tasks.items.find((item) => item.id === id);
  if (!task) return fail(`Task ${id} was not found.`);
  await deleteTask(task.id);
  return { content: `Task "${task.title}" deleted.`, isError: false };
}

async function runCreateDocument(input, { getState }) {
  const state = getState();
  if (!selectIsAdmin(state)) return adminOnly("add documents");
  const title = String(input.title ?? "").trim();
  if (!title) return fail("A document title is required.");
  if (!DOCUMENT_CATEGORIES.some(([key]) => key === input.category)) {
    return fail(`Unknown category "${input.category}".`);
  }
  for (const field of ["dueDate", "renewalDate"]) {
    if (input[field] && !DATE_ONLY.test(input[field])) {
      return fail(`${field} must be YYYY-MM-DD.`);
    }
  }
  const amount = input.amount == null ? null : Number(input.amount);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
    return fail("amount must be a positive number in VND.");
  }
  const responsibleMemberId = state.members.byId[input.responsibleMemberId]
    ? input.responsibleMemberId
    : "";

  await createDocument({
    householdId: state.auth.user.householdId,
    createdBy: state.auth.user.uid,
    title,
    category: input.category,
    provider: input.provider ?? "",
    referenceNumber: input.referenceNumber ?? "",
    amount,
    billingCycle: input.billingCycle ?? "one-time",
    dueDate: input.dueDate ?? "",
    renewalDate: input.renewalDate ?? "",
    isPaid: Boolean(input.isPaid),
    description: input.description ?? "",
    responsibleMemberId,
  });
  return { content: `Document "${title}" created.`, isError: false };
}

// Saves a document the user checked after a photo scan. `values` are DocumentForm values.
export const saveScannedDocument = createAsyncThunk(
  "chat/saveScannedDocument",
  async (values, { getState }) => {
    const state = getState();
    if (!selectIsAdmin(state)) throw new Error("Only an admin can add documents.");
    await createDocument({
      ...values,
      householdId: state.auth.user.householdId,
      createdBy: state.auth.user.uid,
    });
  },
);

async function runDeleteDocument({ id }, { getState }) {
  const state = getState();
  if (!selectIsAdmin(state)) return adminOnly("delete documents");
  const document = state.documents.items.find((item) => item.id === id);
  if (!document) return fail(`Document ${id} was not found.`);
  await deleteDocument(document.id, document.images);
  return { content: `Document "${document.title}" deleted.`, isError: false };
}

// Language and theme are checked here too: the model's input is not trusted.
async function runSetLanguage({ language }) {
  if (!LANGUAGES.includes(language)) {
    return {
      content: `Unknown language "${language}". Use one of: ${LANGUAGES.join(", ")}.`,
      isError: true,
    };
  }
  await i18n.changeLanguage(language);
  return { content: `App language changed to ${LANGUAGE_NAMES[language]}.`, isError: false };
}

async function runSetTheme({ theme }, { dispatch }) {
  if (!THEMES.includes(theme)) {
    return {
      content: `Unknown theme "${theme}". Use one of: ${THEMES.join(", ")}.`,
      isError: true,
    };
  }
  dispatch(setTheme(theme));
  return { content: `App theme changed to ${theme}.`, isError: false };
}

const ACTION_RUNNERS = {
  set_switches: runSetSwitches,
  create_task: runCreateTask,
  update_task: runUpdateTask,
  delete_task: runDeleteTask,
  create_document: runCreateDocument,
  delete_document: runDeleteDocument,
  set_language: runSetLanguage,
  set_theme: runSetTheme,
};

// Runs (or declines) the actions the assistant asked for, hands the results back
// to it and asks for the follow-up reply.
export const resolveChatActions = createAsyncThunk(
  "chat/resolveActions",
  async (approved, thunkApi) => {
    const { dispatch, getState } = thunkApi;
    const cleared = watchForClear(getState);
    const { conversation, pendingActions } = getState().chat;
    const results = [];
    for (const toolUse of pendingActions) {
      if (cleared()) break;
      let result;
      if (!approved) {
        result = { content: "The user declined this action.", isError: true };
      } else {
        try {
          const run = ACTION_RUNNERS[toolUse.name];
          result = run
            ? await run(toolUse.input ?? {}, { ...thunkApi, cleared })
            : { content: `Unknown tool ${toolUse.name}.`, isError: true };
        } catch (err) {
          result = { content: err.message || "Action failed.", isError: true };
        }
      }
      results.push({ toolUseId: toolUse.id, ...result });
    }
    if (!cleared()) {
      dispatch(addToolResults([...(getState().chat.readResults ?? []), ...results]));
      await dispatch(requestChatReply());
    }
    return conversation;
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

const initialState = {
  conversation: 0, // goes up on every clear
  messages: [],
  pendingActions: [], // tool calls waiting for the user's confirmation
  readResults: [], // searches already run in the same turn as those
  resolving: false,
  status: "idle", // idle | sending | error
  error: null,
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    addUserMessage: (state, action) => {
      state.messages.push(createMessage("user", action.payload));
    },
    // Something the app itself says, such as the outcome of a photo scan. It answers the
    // last message, so an earlier failed reply is no longer worth retrying.
    addAssistantMessage: (state, action) => {
      state.messages.push(createMessage("assistant", action.payload));
      state.status = "idle";
      state.error = null;
    },
    // Hidden turn that answers the assistant's tool calls.
    addToolResults: (state, action) => {
      state.messages.push(
        createMessage("user", "", { toolResults: action.payload, hidden: true }),
      );
      state.pendingActions = [];
      state.readResults = [];
    },
    // A reply that only searched, and what the searches found.
    addSearchRound: (state, action) => {
      const { reply, results } = action.payload;
      state.messages.push(
        createMessage(reply.role, reply.content, { blocks: reply.blocks }),
        createMessage("user", "", { toolResults: results, hidden: true }),
      );
    },
    clearChat: (state) => ({
      ...initialState,
      conversation: state.conversation + 1,
    }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(requestChatReply.pending, (state) => {
        state.status = "sending";
        state.error = null;
      })
      .addCase(requestChatReply.fulfilled, (state, action) => {
        if (!action.payload) return; // the chat was cleared meanwhile
        const { role, content, blocks, toolUses } = action.payload;
        state.status = "idle";
        state.messages.push(createMessage(role, content, { blocks }));
        state.pendingActions = toolUses ?? [];
        state.readResults = action.payload.readResults ?? [];
      })
      .addCase(requestChatReply.rejected, (state, action) => {
        state.status = "error";
        state.error = action.error.message || "Unknown error";
      })
      .addCase(resolveChatActions.pending, (state) => {
        state.resolving = true;
      })
      .addCase(resolveChatActions.fulfilled, (state, action) => {
        if (action.payload !== state.conversation) return;
        state.resolving = false;
      })
      .addCase(resolveChatActions.rejected, (state) => {
        state.resolving = false;
      });
  },
});

export const {
  addUserMessage,
  addAssistantMessage,
  addToolResults,
  addSearchRound,
  clearChat,
} = chatSlice.actions;

export const chatReducer = chatSlice.reducer;
