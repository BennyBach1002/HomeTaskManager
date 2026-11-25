import { configureStore } from "@reduxjs/toolkit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "../../i18n.js";
import { createDocument, deleteDocument } from "../../services/firebase/documents";
import { createTask, deleteTask, updateTask } from "../../services/firebase/tasks";
import {
  chatReducer,
  MAX_SEARCH_ROUNDS,
  requestChatReply,
  resolveChatActions,
  saveScannedDocument,
} from "../chatSlice";
import { sendMessage } from "../../services/ai/chatService";
import { themeReducer } from "../themeSlice";

// The follow-up reply after the actions is not under test.
vi.mock("../../services/ai/chatService", () => ({
  sendMessage: vi.fn(async () => ({ role: "assistant", content: "done", blocks: [], toolUses: [] })),
}));
vi.mock("../../services/ai/chatContext", () => ({ buildChatContext: () => ({}) }));
vi.mock("../../services/firebase/tasks", () => ({
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}));
vi.mock("../../services/firebase/documents", () => ({
  createDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));

const ADMIN = { uid: "admin-1", role: "admin", householdId: "home-1" };
const MEMBER = { uid: "member-1", role: "member", householdId: "home-1" };

const TASKS = [
  { id: "open", title: "Wash dishes", status: "pending", assignedTo: null },
  { id: "mine", title: "Mow lawn", status: "pending", assignedTo: MEMBER.uid },
  { id: "theirs", title: "Cook", status: "pending", assignedTo: "someone-else" },
  { id: "mine-done", title: "Laundry", status: "completed", assignedTo: MEMBER.uid },
];
const DOCUMENTS = [
  { id: "doc-1", title: "Electricity bill", images: [{ storagePath: "documents/doc-1/images/a" }] },
];

function storeWith(user, ...toolUses) {
  return configureStore({
    reducer: {
      chat: chatReducer,
      theme: themeReducer,
      aqara: () => ({ status: "ready", switches: [] }),
      auth: () => ({ user }),
      members: () => ({ byId: { [MEMBER.uid]: {}, [ADMIN.uid]: {} } }),
      tasks: () => ({ items: TASKS, loading: false, error: null }),
      documents: () => ({ items: DOCUMENTS }),
    },
    preloadedState: {
      chat: { messages: [], pendingActions: toolUses, resolving: false, status: "idle", error: null },
    },
  });
}

const call = (name, input) => ({ id: "t1", name, input });
const resultsOf = (store) =>
  store.getState().chat.messages.find((m) => m.toolResults).toolResults;

async function run(user, name, input) {
  const store = storeWith(user, call(name, input));
  await store.dispatch(resolveChatActions(true));
  return { store, result: resultsOf(store)[0] };
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("en");
});

describe("chat actions for language and theme", () => {
  it("changes the theme the user confirmed", async () => {
    const { store, result } = await run(MEMBER, "set_theme", { theme: "ghibli" });
    expect(store.getState().theme.mode).toBe("ghibli");
    expect(result.isError).toBe(false);
  });

  it("changes the language the user confirmed", async () => {
    const { result } = await run(MEMBER, "set_language", { language: "vi" });
    expect(i18n.resolvedLanguage).toBe("vi");
    expect(result.isError).toBe(false);
  });

  it("refuses a theme or language the model made up", async () => {
    const store = storeWith(
      MEMBER,
      call("set_theme", { theme: "neon" }),
      call("set_language", { language: "fr" }),
    );
    const before = store.getState().theme.mode;
    await store.dispatch(resolveChatActions(true));

    expect(resultsOf(store).map((r) => r.isError)).toEqual([true, true]);
    expect(store.getState().theme.mode).toBe(before);
    expect(i18n.resolvedLanguage).toBe("en");
  });

  it("changes nothing when the user declines", async () => {
    const store = storeWith(MEMBER, call("set_theme", { theme: "ghibli" }));
    const before = store.getState().theme.mode;
    await store.dispatch(resolveChatActions(false));
    expect(store.getState().theme.mode).toBe(before);
  });
});

describe("chat actions follow the signed-in user's role", () => {
  it.each([
    ["create_task", { title: "Buy rice" }, createTask],
    ["delete_task", { id: "open" }, deleteTask],
    ["create_document", { title: "Bill", category: "utility" }, createDocument],
    ["delete_document", { id: "doc-1" }, deleteDocument],
  ])("%s is refused for a member and does nothing", async (name, input, service) => {
    const { result } = await run(MEMBER, name, input);
    expect(result.isError).toBe(true);
    expect(result.content).toMatch(/ask an admin/i);
    expect(service).not.toHaveBeenCalled();
  });

  it("lets an admin delete a task", async () => {
    const { result } = await run(ADMIN, "delete_task", { id: "open" });
    expect(deleteTask).toHaveBeenCalledWith("open");
    expect(result.isError).toBe(false);
  });

  it("lets an admin delete a document along with its images", async () => {
    await run(ADMIN, "delete_document", { id: "doc-1" });
    expect(deleteDocument).toHaveBeenCalledWith("doc-1", DOCUMENTS[0].images);
  });

  it("lets an admin create a document and fills the household and author itself", async () => {
    const { result } = await run(ADMIN, "create_document", {
      title: " Water bill ",
      category: "utility",
      amount: 250000,
      dueDate: "2026-12-05",
    });
    expect(result.isError).toBe(false);
    expect(createDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        householdId: "home-1",
        createdBy: ADMIN.uid,
        title: "Water bill",
        category: "utility",
        amount: 250000,
        billingCycle: "one-time",
        dueDate: "2026-12-05",
      }),
    );
  });

  it("rejects a document with a made-up category or a bad date", async () => {
    const bad = await run(ADMIN, "create_document", { title: "X", category: "pets" });
    const badDate = await run(ADMIN, "create_document", {
      title: "X",
      category: "other",
      dueDate: "tomorrow",
    });
    expect(bad.result.isError).toBe(true);
    expect(badDate.result.isError).toBe(true);
    expect(createDocument).not.toHaveBeenCalled();
  });

  it("refuses a delete for an id that does not exist", async () => {
    const { result } = await run(ADMIN, "delete_task", { id: "nope" });
    expect(result.isError).toBe(true);
    expect(deleteTask).not.toHaveBeenCalled();
  });
});

describe("update_task", () => {
  it("lets an admin change any field", async () => {
    const { result } = await run(ADMIN, "update_task", {
      id: "theirs",
      title: "Cook dinner",
      assigneeId: MEMBER.uid,
      dueDate: "2026-12-01",
      estimatedCost: 120000.4,
    });
    expect(result.isError).toBe(false);
    expect(updateTask).toHaveBeenCalledWith("theirs", {
      title: "Cook dinner",
      assignedTo: MEMBER.uid,
      dueDate: new Date("2026-12-01T00:00"),
      estimatedCost: 120000,
    });
  });

  it("lets a member take an unassigned open task, like the Take button", async () => {
    const { result } = await run(MEMBER, "update_task", { id: "open", assigneeId: MEMBER.uid });
    expect(result.isError).toBe(false);
    expect(updateTask).toHaveBeenCalledWith("open", { assignedTo: MEMBER.uid });
  });

  it("lets a member complete their own task and reopen their own done task", async () => {
    await run(MEMBER, "update_task", { id: "mine", status: "completed" });
    await run(MEMBER, "update_task", { id: "mine-done", status: "pending" });
    expect(updateTask).toHaveBeenCalledWith("mine", { status: "completed" });
    expect(updateTask).toHaveBeenCalledWith("mine-done", { status: "pending" });
  });

  it.each([
    ["rename a task", { id: "mine", title: "New name" }],
    ["assign a task to someone else", { id: "open", assigneeId: ADMIN.uid }],
    ["take a task someone else holds", { id: "theirs", assigneeId: MEMBER.uid }],
    ["complete a task assigned to someone else", { id: "theirs", status: "completed" }],
  ])("refuses a member who tries to %s", async (_, input) => {
    const { result } = await run(MEMBER, "update_task", input);
    expect(result.isError).toBe(true);
    expect(result.content).toMatch(/ask an admin/i);
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("refuses bad input before touching the task", async () => {
    const cases = [
      { id: "nope", title: "x" },
      { id: "open" },
      { id: "open", dueDate: "soon" },
      { id: "open", assigneeId: "stranger" },
      { id: "open", status: "archived" },
      { id: "open", title: "  " },
    ];
    for (const input of cases) {
      const { result } = await run(ADMIN, "update_task", input);
      expect(result.isError, JSON.stringify(input)).toBe(true);
    }
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("clears a due date and an assignee when the model sends null", async () => {
    await run(ADMIN, "update_task", { id: "mine", dueDate: null, assigneeId: null });
    expect(updateTask).toHaveBeenCalledWith("mine", { dueDate: null, assignedTo: null });
  });
});

describe("searching", () => {
  const asks = (...toolUses) => ({ role: "assistant", content: "", blocks: toolUses, toolUses });
  const search = (id) => ({ id, name: "search_tasks", input: { text: "dishes" } });
  const remove = { id: "del", name: "delete_task", input: { id: "open" } };
  const sentResults = (store) =>
    store.getState().chat.messages.filter((m) => m.toolResults).flatMap((m) => m.toolResults);

  it("runs a search without asking and lets the assistant answer from it", async () => {
    sendMessage.mockResolvedValueOnce(asks(search("s1")));
    const store = storeWith(MEMBER);
    await store.dispatch(requestChatReply());

    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(store.getState().chat.pendingActions).toEqual([]);
    expect(sentResults(store)[0].content).toContain("Wash dishes");
  });

  it("holds a change made in the same reply and sends both results together", async () => {
    sendMessage.mockResolvedValueOnce(asks(search("s1"), remove));
    const store = storeWith(ADMIN);
    await store.dispatch(requestChatReply());

    expect(deleteTask).not.toHaveBeenCalled();
    expect(store.getState().chat.pendingActions).toEqual([remove]);

    await store.dispatch(resolveChatActions(true));
    expect(deleteTask).toHaveBeenCalledWith("open");
    expect(sentResults(store).map((r) => r.toolUseId)).toEqual(["s1", "del"]);
  });

  it("stops an assistant that keeps searching, with every search answered", async () => {
    for (let n = 0; n <= MAX_SEARCH_ROUNDS; n += 1) {
      sendMessage.mockResolvedValueOnce(asks(search(`s${n}`)));
    }
    const store = storeWith(MEMBER);
    await store.dispatch(requestChatReply());

    expect(sendMessage).toHaveBeenCalledTimes(MAX_SEARCH_ROUNDS + 1);
    expect(sentResults(store)).toHaveLength(MAX_SEARCH_ROUNDS + 1);
    expect(sentResults(store).at(-1).isError).toBe(true);
    expect(store.getState().chat.messages.at(-1).content).toMatch(/more specific/);
  });
});

describe("saving a scanned document", () => {
  const values = { title: "Water bill", category: "utility", images: [] };

  it("saves for an admin under their household", async () => {
    await storeWith(ADMIN).dispatch(saveScannedDocument(values)).unwrap();
    expect(createDocument).toHaveBeenCalledWith({
      ...values,
      householdId: "home-1",
      createdBy: ADMIN.uid,
    });
  });

  it("is refused for a member", async () => {
    const result = storeWith(MEMBER).dispatch(saveScannedDocument(values)).unwrap();
    await expect(result).rejects.toMatchObject({ message: expect.stringMatching(/admin/i) });
    expect(createDocument).not.toHaveBeenCalled();
  });
});
