import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/firebase/client", () => ({ db: {}, storage: {}, auth: {} }));
vi.mock("../../../services/images/heic.js", () => ({
  isHeicFile: () => false,
  convertHeicToJpeg: vi.fn(),
}));

import { i18n } from "../../../i18n.js";
import { chatReducer } from "../../../store/chatSlice";
import { ChatPage } from "../ChatPage";

const gang = (channel, label) => ({
  id: `d1:${channel}`,
  name: "Wall switch",
  label,
  channel,
  channels: 2,
});

function renderPending(switches, changes) {
  const slice = (state) => () => state;
  const items = slice({ items: [], loading: false, error: null });
  const store = configureStore({
    reducer: {
      chat: chatReducer,
      auth: slice({ user: { uid: "u1", role: "admin", householdId: "h1" } }),
      members: slice({ byId: {} }),
      aqara: slice({ switches }),
      theme: slice({ mode: "black" }),
      tasks: items,
      documents: items,
      expenses: items,
      meters: items,
    },
    preloadedState: {
      chat: {
        messages: [],
        pendingActions: [{ id: "t1", name: "set_switches", input: { changes } }],
        readResults: [],
        resolving: false,
        status: "idle",
        error: null,
      },
    },
  });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>
    </Provider>,
  );
}

describe("switch confirmation", () => {
  beforeAll(async () => {
    window.HTMLElement.prototype.scrollIntoView = () => {};
    await i18n.changeLanguage("en");
  });

  it("names the channel of a multi-switch, by label or number", () => {
    renderPending(
      [gang(1, "Bedroom light"), gang(2, null)],
      [
        { id: "d1:1", on: false },
        { id: "d1:2", on: false },
      ],
    );

    expect(screen.getByText("Turn off Bedroom light - Wall switch")).toBeInTheDocument();
    expect(screen.getByText("Turn off Channel 2 - Wall switch")).toBeInTheDocument();
  });
});
