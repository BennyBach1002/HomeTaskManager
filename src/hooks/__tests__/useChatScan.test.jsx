import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import { createDocument } from "../../services/firebase/documents";
import { chatReducer } from "../../store/chatSlice";
import { useChatScan } from "../useChatScan";

vi.mock("../../services/firebase/documents", () => ({
  createDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));
vi.mock("../../services/firebase/tasks", () => ({
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}));
vi.mock("../../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(),
  setAqaraSwitch: vi.fn(),
}));
vi.mock("../../services/images/prepareForScan.js", () => ({
  isImageFile: vi.fn(),
  toDisplayableImages: vi.fn(),
}));

describe("useChatScan", () => {
  // Signing out leaves the chat page while a save may still be running.
  it("posts no message when the chat page closed during the save", async () => {
    let finish;
    createDocument.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const store = configureStore({
      reducer: {
        chat: chatReducer,
        auth: () => ({ user: { uid: "admin-1", role: "admin", householdId: "home-1" } }),
      },
    });
    const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
    const { result, unmount } = renderHook(() => useChatScan(), { wrapper });

    let saving;
    act(() => {
      saving = result.current.save({ title: "Private bill" });
    });
    unmount();
    finish();
    await saving;

    expect(store.getState().chat.messages).toEqual([]);
  });
});
