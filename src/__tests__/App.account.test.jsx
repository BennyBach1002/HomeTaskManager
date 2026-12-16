import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase. The test decides who is signed in.
const auth = vi.hoisted(() => ({ change: null, households: {} }));

vi.mock("../services/firebase", () => ({
  observeAuthState: vi.fn((onChange) => {
    auth.change = onChange;
    return () => {};
  }),
  getUserProfile: vi.fn(async (uid) => ({ id: uid, householdId: auth.households[uid] })),
  createUserProfile: vi.fn(),
  ensureDueSoonNotification: vi.fn(),
  refreshPush: vi.fn(async () => {}),
  observeExpenses: vi.fn(() => () => {}),
  observeHouseholdMembers: vi.fn(() => () => {}),
  observeMeterReadings: vi.fn(() => () => {}),
  observeNotifications: vi.fn(() => () => {}),
  observeTasks: vi.fn(() => () => {}),
  observeDocuments: vi.fn(() => () => {}),
  signOutUser: vi.fn(),
  loginWithEmail: vi.fn(),
  registerWithEmail: vi.fn(),
  resetPassword: vi.fn(),
  sendVerificationEmail: vi.fn(),
  refreshEmailVerified: vi.fn(),
  verifyResetCode: vi.fn(),
  confirmNewPassword: vi.fn(),
  applyEmailActionCode: vi.fn(),
}));
vi.mock("../services/firebase/households.js", () => ({ observeHousehold: vi.fn(() => () => {}) }));
vi.mock("../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(async () => []),
  setAqaraSwitch: vi.fn(),
}));
// The assistant asks for a change, which leaves a Confirm card waiting.
vi.mock("../services/ai/chatService", () => ({
  sendMessage: vi.fn(async () => ({
    role: "assistant",
    content: "Shall I delete it?",
    blocks: [],
    toolUses: [{ id: "t1", name: "delete_task", input: { id: "secret" } }],
  })),
}));
// heic2any needs a browser Worker, which jsdom does not have.
vi.mock("../services/images/heic.js", () => ({
  isHeicFile: vi.fn(),
  convertHeicToJpeg: vi.fn(),
}));

import { App } from "../App";
import { createUserProfile, getUserProfile, signOutUser } from "../services/firebase";
import { addUserMessage, requestChatReply } from "../store/chatSlice";
import { store } from "../store/store";

async function signIn(uid, householdId = "home-1") {
  auth.households[uid] = householdId;
  await act(() => auth.change({ uid }));
  await waitFor(() => expect(store.getState().auth.user).toMatchObject({ uid, householdId }));
}

async function chatAs(uid) {
  await signIn(uid);
  await act(async () => {
    store.dispatch(addUserMessage("my secret"));
    await store.dispatch(requestChatReply());
  });
  expect(store.getState().chat.pendingActions).toHaveLength(1);
}

const expectEmptyChat = () =>
  expect(store.getState().chat).toMatchObject({ messages: [], pendingActions: [] });

describe("the chat and the signed-in account", () => {
  // Testing Library unmounts after each test, so every test renders the app again.
  beforeEach(async () => {
    render(<App />);
    await act(() => auth.change(null));
  });

  it("is emptied, Confirm card included, on sign-out", async () => {
    await chatAs("alice");
    await act(() => auth.change(null));
    expectEmptyChat();
  });

  it("is emptied when another account takes over", async () => {
    await chatAs("alice");
    await signIn("bob");
    expectEmptyChat();
  });

  it("is emptied when the user moves to another household", async () => {
    await chatAs("alice");
    await signIn("alice", "home-2");
    expectEmptyChat();
  });

  it("is kept when the same account is announced again", async () => {
    await chatAs("alice");
    await signIn("alice");
    expect(store.getState().chat.messages).toHaveLength(2);
  });
});

describe("the signed-in user's email status", () => {
  beforeEach(async () => {
    render(<App />);
    await act(() => auth.change(null));
  });

  // The Firestore profile has no emailVerified field; Firebase Auth owns it.
  it.each([true, false])("comes from Firebase Auth (emailVerified %s)", async (emailVerified) => {
    auth.households.carol = "home-1";
    await act(() => auth.change({ uid: "carol", emailVerified }));
    await waitFor(() => expect(store.getState().auth.user).toMatchObject({ uid: "carol", emailVerified }));
  });
});

describe("an account with no profile", () => {
  it("gets one instead of being signed out", async () => {
    render(<App />);
    await act(() => auth.change(null));
    getUserProfile.mockResolvedValueOnce(null);
    await signIn("dave", null);
    expect(createUserProfile).toHaveBeenCalledWith({ uid: "dave" }, {});
    expect(signOutUser).not.toHaveBeenCalled();
  });
});
