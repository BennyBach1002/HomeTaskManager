// Work still running when the chat is cleared (as on sign-out) must not carry on.
import { configureStore } from "@reduxjs/toolkit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendMessage } from "../../services/ai/chatService";
import { deleteTask } from "../../services/firebase/tasks";
import { setAqaraSwitch } from "../../services/smarthome/aqara";
import { aqaraReducer } from "../aqaraSlice";
import {
  addUserMessage,
  chatReducer,
  clearChat,
  requestChatReply,
  resolveChatActions,
} from "../chatSlice";

vi.mock("../../services/ai/chatService", () => ({ sendMessage: vi.fn() }));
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
vi.mock("../../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(),
  setAqaraSwitch: vi.fn(),
}));

const reply = (content, ...toolUses) => ({
  role: "assistant",
  content,
  blocks: toolUses,
  toolUses,
});
const switches = [
  { id: "a", did: "a", endpointId: 1, name: "Lamp A", channels: 1 },
  { id: "b", did: "b", endpointId: 1, name: "Lamp B", channels: 1 },
];

function makeStore() {
  return configureStore({
    reducer: {
      chat: chatReducer,
      aqara: aqaraReducer,
      auth: () => ({ user: { uid: "admin-1", role: "admin", householdId: "home-1" } }),
      members: () => ({ byId: {} }),
      tasks: () => ({
        items: [
          { id: "one", title: "One" },
          { id: "two", title: "Two" },
        ],
      }),
    },
    preloadedState: {
      aqara: { switches, status: "succeeded", error: null, pending: {}, toggleErrors: {} },
    },
  });
}

// A promise the test settles by hand.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const emptyChat = {
  messages: [],
  pendingActions: [],
  readResults: [],
  resolving: false,
  status: "idle",
  error: null,
};

// Gets the store to a Confirm card for these actions.
async function proposing(...toolUses) {
  const store = makeStore();
  sendMessage.mockResolvedValueOnce(reply("Confirm?", ...toolUses));
  store.dispatch(addUserMessage("do it"));
  await store.dispatch(requestChatReply());
  sendMessage.mockClear();
  return store;
}

beforeEach(() => vi.resetAllMocks());

describe("a reply in flight when the chat is cleared", () => {
  it.each([
    ["an answer", (call) => call.resolve(reply("old answer"))],
    ["a failure", (call) => call.reject(new Error("old failure"))],
    [
      "a search",
      (call) => call.resolve(reply("", { id: "s", name: "search_tasks", input: {} })),
    ],
  ])("drops %s", async (_, settle) => {
    const call = deferred();
    sendMessage.mockReturnValueOnce(call.promise);
    const store = makeStore();
    store.dispatch(addUserMessage("hello"));
    const running = store.dispatch(requestChatReply());

    store.dispatch(clearChat());
    settle(call);
    await running;

    expect(store.getState().chat).toMatchObject(emptyChat);
    expect(sendMessage).toHaveBeenCalledTimes(1);
  });
});

describe("confirmed actions in flight when the chat is cleared", () => {
  it("runs no further action and reports nothing back", async () => {
    const remove = (id) => ({ id, name: "delete_task", input: { id } });
    const store = await proposing(remove("one"), remove("two"));
    const write = deferred();
    deleteTask.mockReturnValueOnce(write.promise);
    const running = store.dispatch(resolveChatActions(true));

    store.dispatch(clearChat());
    expect(store.getState().chat.resolving).toBe(false);
    write.resolve();
    await running;

    expect(deleteTask.mock.calls).toEqual([["one"]]);
    expect(sendMessage).not.toHaveBeenCalled();
    expect(store.getState().chat).toMatchObject(emptyChat);
  });

  it("flips no further switch", async () => {
    const store = await proposing({
      id: "t",
      name: "set_switches",
      input: { changes: [{ id: "a", on: true }, { id: "b", on: true }] },
    });
    const flip = deferred();
    setAqaraSwitch.mockReturnValueOnce(flip.promise);
    const running = store.dispatch(resolveChatActions(true));

    store.dispatch(clearChat());
    flip.resolve();
    await running;

    expect(setAqaraSwitch).toHaveBeenCalledTimes(1);
    expect(store.getState().chat).toMatchObject(emptyChat);
  });
});
