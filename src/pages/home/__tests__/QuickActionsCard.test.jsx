import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase or real switches.
vi.mock("../../../services/firebase", () => ({
  updateMyStatus: vi.fn(),
  updateMyLights: vi.fn(),
}));
vi.mock("../../../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(),
  setAqaraSwitch: vi.fn(),
}));

import { updateMyLights, updateMyStatus } from "../../../services/firebase";
import {
  fetchAqaraSwitches,
  setAqaraSwitch,
} from "../../../services/smarthome/aqara";
import { aqaraReducer, loadAqaraSwitches } from "../../../store/aqaraSlice";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { membersReducer, setMembers } from "../../../store/membersSlice";
import { QuickActionsCard } from "../QuickActionsCard";

const lamp = (did, extra) => ({
  id: `${did}:1`,
  did,
  endpointId: 1,
  name: did,
  channel: 1,
  channels: 1,
  label: null,
  room: "Bedroom",
  online: true,
  on: false,
  ...extra,
});

async function renderCard({ lights = [], switches = [], loadFails } = {}) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      members: membersReducer,
      aqara: aqaraReducer,
    },
  });
  store.dispatch(setAuthUser({ uid: "u1", householdId: "h1" }));
  store.dispatch(setMembers([{ id: "u1", lights }]));
  if (loadFails) {
    vi.mocked(fetchAqaraSwitches).mockRejectedValueOnce(new Error("down"));
  } else {
    vi.mocked(fetchAqaraSwitches).mockResolvedValueOnce(switches);
  }
  await store.dispatch(loadAqaraSwitches());
  render(
    <Provider store={store}>
      <MemoryRouter>
        <QuickActionsCard />
      </MemoryRouter>
    </Provider>,
  );
  return { store, user: userEvent.setup() };
}

const press = (user, name) =>
  user.click(screen.getByRole("button", { name }));
const sent = () =>
  vi.mocked(setAqaraSwitch).mock.calls.map(([{ did, on }]) => [did, on]);

describe("QuickActionsCard", () => {
  beforeEach(() => {
    vi.mocked(updateMyStatus).mockReset().mockResolvedValue();
    vi.mocked(updateMyLights).mockReset().mockResolvedValue();
    vi.mocked(setAqaraSwitch).mockReset().mockResolvedValue();
    vi.mocked(fetchAqaraSwitches).mockReset();
  });

  it.each([
    ["I'm home", "home", true],
    ["Heading out", "away", false],
    ["Going to sleep", "sleeping", false],
  ])("%s sets the %s status and only my lights", async (name, key, on) => {
    const { user } = await renderCard({
      lights: ["desk:1", "bed:1"],
      switches: [lamp("desk"), lamp("bed"), lamp("hall")],
    });

    await press(user, name);

    expect(updateMyStatus).toHaveBeenCalledExactlyOnceWith({ key });
    await screen.findByText(`2 of 2 lights ${on ? "on" : "off"}`);
    expect(sent()).toEqual([
      ["desk", on],
      ["bed", on],
    ]);
  });

  it("keeps going after a failure and counts offline and missing switches as not done", async () => {
    vi.mocked(setAqaraSwitch).mockRejectedValueOnce(new Error("timeout"));
    const { user } = await renderCard({
      lights: ["desk:1", "gone:1", "off:1", "bed:1"],
      switches: [lamp("desk"), lamp("off", { online: false }), lamp("bed")],
    });

    await press(user, "I'm home");

    await screen.findByText("1 of 4 lights on");
    expect(sent().map(([did]) => did)).toEqual(["desk", "off", "bed"]);
  });

  it("sets only the status when no lights are chosen", async () => {
    const { user } = await renderCard({ switches: [lamp("desk")] });

    expect(
      screen.getByRole("button", { name: "Choose my lights" }),
    ).toBeInTheDocument();
    await press(user, "I'm home");

    expect(updateMyStatus).toHaveBeenCalledOnce();
    expect(setAqaraSwitch).not.toHaveBeenCalled();
  });

  it("waits while the switches load", async () => {
    const { store } = await renderCard({ lights: ["desk:1"] });
    vi.mocked(fetchAqaraSwitches).mockReturnValueOnce(new Promise(() => {}));

    store.dispatch(loadAqaraSwitches());

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "I'm home" })).toBeDisabled(),
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Loading your lights",
    );
  });

  it("still sets the status when Aqara failed, and Retry switches the lights", async () => {
    const { user } = await renderCard({ lights: ["desk:1"], loadFails: true });

    await press(user, "I'm home");
    expect(updateMyStatus).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert").textContent).toContain(
      "Your lights did not change.",
    );

    vi.mocked(fetchAqaraSwitches).mockResolvedValueOnce([lamp("desk")]);
    await press(user, "Retry");

    await screen.findByText("1 of 1 lights on");
    expect(sent()).toEqual([["desk", true]]);
  });

  it("saves the ticked switches and drops ones that no longer exist", async () => {
    const { user } = await renderCard({
      lights: ["gone:1"],
      switches: [lamp("desk"), lamp("bed")],
    });

    await press(user, "My lights (1)");
    await user.click(screen.getByRole("checkbox", { name: "bed" }));
    await press(user, "Save");

    expect(updateMyLights).toHaveBeenCalledExactlyOnceWith(["bed:1"]);
    expect(setAqaraSwitch).not.toHaveBeenCalled();
  });

  it("reports a rejected save, and clears the report on the next try", async () => {
    vi.mocked(updateMyStatus).mockRejectedValueOnce(
      new Error("permission-denied"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user } = await renderCard();

    await press(user, "I'm home");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Could not save your status",
      ),
    );

    await press(user, "I'm home");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
