import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Only the network client is replaced. The slice, thunks and page are real.
vi.mock("../../../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(),
  setAqaraSwitch: vi.fn(),
}));
vi.mock("../../../components/BottomNav", () => ({ BottomNav: () => null }));

import { fetchAqaraSwitches, setAqaraSwitch } from "../../../services/smarthome/aqara";
import {
  aqaraReducer,
  clearAqara,
  loadAqaraSwitches,
} from "../../../store/aqaraSlice";
import { SmartHomePage } from "../SmartHomePage";

const lamp = {
  id: "d1:1",
  did: "d1",
  endpointId: 1,
  name: "Nhóm đèn Bang",
  channel: 1,
  channels: 1,
  label: "Đèn",
  room: "Bang",
  online: true,
  on: false,
};

const createStore = () => configureStore({ reducer: { aqara: aqaraReducer } });

// The page never fetches on open, so load first, as App does at sign-in.
function renderPage(store = createStore()) {
  if (store.getState().aqara.status === "idle") store.dispatch(loadAqaraSwitches());
  render(
    <Provider store={store}>
      <MemoryRouter>
        <SmartHomePage />
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe("SmartHomePage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fetches nothing on open, only when Refresh is clicked", async () => {
    fetchAqaraSwitches.mockResolvedValue([lamp]);
    const store = createStore();
    await store.dispatch(loadAqaraSwitches());
    fetchAqaraSwitches.mockClear();
    renderPage(store);

    expect(screen.getByRole("heading", { name: "Đèn - Nhóm đèn Bang" })).toBeInTheDocument();
    expect(fetchAqaraSwitches).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(fetchAqaraSwitches).toHaveBeenCalledTimes(1);
  });

  it("drops the answer of a load that was cleared by a sign-out", async () => {
    let answer;
    fetchAqaraSwitches.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const store = createStore();
    const load = store.dispatch(loadAqaraSwitches());
    store.dispatch(clearAqara());
    answer([lamp]);
    await load;

    expect(store.getState().aqara).toMatchObject({ status: "idle", switches: [] });
  });

  it("lists each switch once, inside its room", async () => {
    fetchAqaraSwitches.mockResolvedValue([lamp]);
    renderPage();

    expect(await screen.findByRole("heading", { name: "Đèn - Nhóm đèn Bang" })).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.queryByText("Aqara switches")).not.toBeInTheDocument();
  });

  it("shows the error with a retry that loads again", async () => {
    fetchAqaraSwitches.mockRejectedValueOnce(Object.assign(new Error("boom"), { code: "unreachable" }));
    fetchAqaraSwitches.mockResolvedValueOnce([lamp]);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the Aqara service.");
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Đèn - Nhóm đèn Bang" })).toBeInTheDocument();
  });

  it("explains an empty account and offers a refresh", async () => {
    fetchAqaraSwitches.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText(/No Aqara switches found/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Refresh" }).length).toBeGreaterThan(0);
  });

  it("sends the opposite state to the client and updates the card after it answers", async () => {
    fetchAqaraSwitches.mockResolvedValue([lamp]);
    setAqaraSwitch.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    const toggle = await screen.findByRole("checkbox", { name: /Đèn - Nhóm đèn Bang/ });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);

    expect(setAqaraSwitch).toHaveBeenCalledWith({ did: "d1", endpointId: 1, on: true });
    expect(await screen.findByRole("checkbox", { name: /Đèn - Nhóm đèn Bang/ })).toBeChecked();
  });

  it("keeps the old state and shows the error when the client fails", async () => {
    fetchAqaraSwitches.mockResolvedValue([lamp]);
    setAqaraSwitch.mockRejectedValue(Object.assign(new Error("denied"), { code: "unknown" }));
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("checkbox", { name: /Đèn - Nhóm đèn Bang/ }));

    expect(await screen.findByText("Couldn't switch it. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Đèn - Nhóm đèn Bang/ })).not.toBeChecked();
  });
});
