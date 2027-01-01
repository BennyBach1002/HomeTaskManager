import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(),
  setAqaraSwitch: vi.fn(),
}));
vi.mock("../../../services/smarthome/tuya", () => ({
  fetchTuyaAcs: vi.fn(),
  sendTuyaAcCommand: vi.fn(),
}));
vi.mock("../../../components/BottomNav", () => ({ BottomNav: () => null }));
vi.mock("../../../services/firebase/client", () => ({ db: {}, auth: {}, storage: {} }));

// One in-memory layout document with Firestore's merge rules: maps merge key by
// key, deleteField() drops a key, and an empty map replaces the stored one.
const firestore = vi.hoisted(() => ({ data: undefined, listener: null, refuse: null, nextId: 1 }));
vi.mock("firebase/firestore", () => {
  const REMOVED = Symbol("deleteField");
  const merge = (stored, change) => {
    const next = { ...stored };
    for (const [key, value] of Object.entries(change)) {
      if (value === REMOVED) delete next[key];
      else if (typeof value === "object" && Object.keys(value).length) {
        next[key] = merge(next[key], value);
      } else next[key] = value;
    }
    return next;
  };
  const emit = () => firestore.listener?.next({ data: () => firestore.data });
  return {
    collection: () => ({}),
    doc: () => ({ id: `r${firestore.nextId++}` }),
    deleteField: () => REMOVED,
    onSnapshot: (_ref, next, error) => {
      firestore.listener = { next, error };
      if (firestore.refuse) error(firestore.refuse);
      else emit();
      return () => {};
    },
    setDoc: async (_ref, change) => {
      if (firestore.refuse) throw firestore.refuse;
      firestore.data = merge(firestore.data, change);
      emit();
    },
  };
});

import { fetchAqaraSwitches, setAqaraSwitch } from "../../../services/smarthome/aqara";
import { fetchTuyaAcs, sendTuyaAcCommand } from "../../../services/smarthome/tuya";
import { aqaraReducer, clearAqara, loadAqaraSwitches } from "../../../store/aqaraSlice";
import { SmartHomePage } from "../SmartHomePage";

const lamp = { id: "d1:1", did: "d1", endpointId: 1, name: "Lamp", channel: 1, channels: 1, online: true, on: false };
const fan = { ...lamp, id: "d2:1", did: "d2", name: "Fan" };
const ac = { id: "r1", name: "Gree", online: true, power: 1, mode: 0, temp: 25, wind: 0, roomTemp: 28.5, humidity: 31 };

function renderPage() {
  const store = configureStore({
    reducer: { aqara: aqaraReducer, auth: () => ({ user: { householdId: "h1" } }) },
  });
  store.dispatch(loadAqaraSwitches());
  render(
    <Provider store={store}>
      <MemoryRouter>
        <SmartHomePage />
      </MemoryRouter>
    </Provider>,
  );
}

const room = (name) => screen.findByRole("article", { name });
const edit = async (user, name) =>
  user.click(within(await room(name)).getByRole("button", { name: "Edit" }));
// The devices the room offers to add are the ones in no room.
const unassigned = async (user, name) => {
  await user.click(within(await room(name)).getByRole("button", { name: "Add device" }));
  const names = within(screen.getByRole("dialog"))
    .queryAllByRole("checkbox")
    .map((box) => box.closest("label").textContent);
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  return names;
};

describe("SmartHomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    Object.assign(firestore, { data: undefined, listener: null, refuse: null });
    fetchAqaraSwitches.mockResolvedValue([lamp, fan]);
    fetchTuyaAcs.mockResolvedValue([ac]);
  });

  it("links to the cameras", () => {
    renderPage();
    expect(screen.getByRole("link", { name: "Cameras" })).toHaveAttribute("href", "/cctv");
  });

  it("drops the answer of a load that was cleared by a sign-out", async () => {
    let answer;
    fetchAqaraSwitches.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const store = configureStore({ reducer: { aqara: aqaraReducer } });
    const load = store.dispatch(loadAqaraSwitches());
    store.dispatch(clearAqara());
    answer([lamp]);
    await load;

    expect(store.getState().aqara).toMatchObject({ status: "idle", switches: [] });
  });

  it("creates a room with the picked devices, from the empty state", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Create room" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("button", { name: "Create room" })).toBeDisabled();
    await user.type(dialog.getByLabelText("Room name"), " Bedroom ");
    await user.click(await dialog.findByRole("checkbox", { name: /Lamp/ }));
    await user.click(await dialog.findByRole("checkbox", { name: /Gree/ }));
    await user.click(dialog.getByRole("button", { name: "Create room" }));

    const card = within(await room("Bedroom"));
    expect(card.getByRole("button", { name: "Lamp" })).toBeInTheDocument();
    expect(card.getByRole("checkbox", { name: "Turn Gree on or off" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await unassigned(user, "Bedroom")).toEqual(["Fan (Aqara)"]);
  });

  it("offers only devices that are in no room, and adds the picked one", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" }, b: { name: "Kitchen" } },
      assignments: { "aqara:d1:1": "a", "tuya:r1": "deleted-room" },
    };
    const user = userEvent.setup();
    renderPage();
    await user.click(within(await room("Kitchen")).getByRole("button", { name: "Add device" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(await dialog.findByRole("checkbox", { name: /Gree/ })).toBeInTheDocument();
    await user.click(await dialog.findByRole("checkbox", { name: /Fan/ }));
    expect(dialog.queryByRole("checkbox", { name: /Lamp/ })).not.toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Add" }));

    expect(within(await room("Kitchen")).getByText("Fan")).toBeInTheDocument();
    expect(within(await room("Bedroom")).getByText("Lamp")).toBeInTheDocument();
  });

  it("creating a room without devices keeps the other rooms' devices", async () => {
    firestore.data = { rooms: { a: { name: "Bedroom" } }, assignments: { "aqara:d1:1": "a" } };
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Create room" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText("Room name"), "Kitchen");
    await user.click(dialog.getByRole("button", { name: "Create room" }));

    expect(await within(await room("Kitchen")).findByText("No devices in this room yet.")).toBeInTheDocument();
    expect(within(await room("Bedroom")).getByText("Lamp")).toBeInTheDocument();
  });

  it("collapses a room and opens it again, leaving edit mode", async () => {
    firestore.data = { rooms: { a: { name: "Bedroom" } }, assignments: { "aqara:d1:1": "a" } };
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("button", { name: "Lamp" });
    await edit(user, "Bedroom");
    const title = screen.getByRole("button", { name: "Bedroom" });
    await user.click(title);

    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Lamp" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add device" })).not.toBeInTheDocument();

    await user.click(title);
    expect(screen.getByRole("button", { name: "Lamp" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("removes a device from its room", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" } },
      assignments: { "aqara:d1:1": "a", "aqara:d2:1": "a" },
    };
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole("button", { name: "Lamp" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Remove|Delete)/ })).not.toBeInTheDocument();
    await edit(user, "Bedroom");
    await user.click(screen.getByRole("button", { name: "Remove Lamp from Bedroom" }));

    const card = within(await room("Bedroom"));
    expect(card.queryByText("Lamp")).not.toBeInTheDocument();
    expect(card.getByText("Fan")).toBeInTheDocument();
    await user.click(card.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("button", { name: /^(Remove|Delete)/ })).not.toBeInTheDocument();
    expect(await unassigned(user, "Bedroom")).toContain("Lamp (Aqara)");
  });

  it("deletes a room after a confirmation and frees its devices", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" }, b: { name: "Kitchen" } },
      assignments: { "aqara:d1:1": "a" },
    };
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Lamp");
    await edit(user, "Bedroom");
    await user.click(screen.getByRole("button", { name: "Delete Bedroom" }));
    expect(await room("Bedroom")).toBeInTheDocument();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));

    expect(screen.queryByRole("article", { name: "Bedroom" })).not.toBeInTheDocument();
    expect(await unassigned(user, "Kitchen")).toContain("Lamp (Aqara)");
    expect(firestore.data).toEqual({ rooms: { b: { name: "Kitchen" } }, assignments: {} });
  });

  it("keeps an AC's last command when it moves to another room", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" }, b: { name: "Kitchen" } },
      assignments: { "tuya:r1": "a" },
    };
    sendTuyaAcCommand.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Raise temperature" }));
    expect(await screen.findByText("26°")).toBeInTheDocument();
    await edit(user, "Bedroom");
    await user.click(screen.getByRole("button", { name: "Remove Gree from Bedroom" }));
    await user.click(within(await room("Kitchen")).getByRole("button", { name: "Add device" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("checkbox", { name: /Gree/ }));
    await user.click(dialog.getByRole("button", { name: "Add" }));

    expect(within(await room("Kitchen")).getByText("26°")).toBeInTheDocument();
  });

  it("shows the room's readings, and changes the AC mode", async () => {
    firestore.data = { rooms: { a: { name: "Bedroom" } }, assignments: { "tuya:r1": "a" } };
    sendTuyaAcCommand.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText("28.5°C · 31% humidity")).toBeInTheDocument();
    const mode = within(screen.getByRole("group", { name: "Mode" }));
    expect(mode.getByRole("button", { name: "Cool" })).toHaveAttribute("aria-pressed", "true");
    await user.click(mode.getByRole("button", { name: "Cool" }));
    expect(sendTuyaAcCommand).not.toHaveBeenCalled();
    await user.click(mode.getByRole("button", { name: "Dry" }));

    expect(sendTuyaAcCommand).toHaveBeenCalledWith({ id: "r1", code: "mode", value: 4 });
    expect(mode.getByRole("button", { name: "Dry" })).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles a switch from its tile, and shows a failed toggle", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" } },
      assignments: { "aqara:d1:1": "a", "aqara:d2:1": "a" },
    };
    fetchAqaraSwitches.mockResolvedValue([lamp, { ...fan, online: false }]);
    setAqaraSwitch.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("busy"));
    const user = userEvent.setup();
    renderPage();
    const tile = await screen.findByRole("button", { name: "Lamp" });
    expect(tile).toHaveAccessibleDescription("Off");
    await user.click(tile);
    expect(setAqaraSwitch).toHaveBeenCalledWith({ did: "d1", endpointId: 1, on: true });
    expect(tile).toHaveAttribute("aria-pressed", "true");
    await user.click(tile);
    expect(await screen.findByRole("alert")).toHaveTextContent("busy");
    expect(tile).toHaveAttribute("aria-pressed", "true");

    const offline = screen.getByRole("button", { name: "Fan" });
    expect(offline).toBeDisabled();
    expect(offline).toHaveAccessibleDescription("Offline");
  });

  it("shows a skeleton only in the room that waits for a device", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" }, b: { name: "Kitchen" } },
      assignments: { "tuya:r1": "a", "aqara:d1:1": "b" },
    };
    fetchTuyaAcs.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(await screen.findByText("Lamp")).toBeInTheDocument();
    expect(within(await room("Bedroom")).getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(within(await room("Kitchen")).queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps Aqara visible when Tuya fails, and retries Tuya alone", async () => {
    firestore.data = {
      rooms: { a: { name: "Bedroom" } },
      assignments: { "aqara:d1:1": "a", "tuya:r1": "a" },
    };
    fetchTuyaAcs.mockRejectedValueOnce(new Error("not subscribed"));
    const user = userEvent.setup();
    renderPage();

    const alert = await screen.findByText("not subscribed");
    const card = within(await room("Bedroom"));
    expect(card.getByText("Lamp")).toBeInTheDocument();
    expect(card.getByText("Some devices in this room couldn't load.")).toBeInTheDocument();
    await user.click(within(alert.parentElement).getByRole("button", { name: "Refresh" }));
    expect(await card.findByText("Gree")).toBeInTheDocument();
    expect(fetchAqaraSwitches).toHaveBeenCalledTimes(1);
  });

  it("shows a brand's load error with no rooms, and the header reloads both brands", async () => {
    fetchTuyaAcs.mockRejectedValueOnce(new Error("not subscribed"));
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText("not subscribed")).toBeInTheDocument();
    expect(screen.getByText(/No rooms yet/)).toBeInTheDocument();
    await user.click(within(screen.getByRole("banner")).getByRole("button", { name: "Refresh" }));

    await waitFor(() => expect(screen.queryByText("not subscribed")).not.toBeInTheDocument());
    expect(fetchAqaraSwitches).toHaveBeenCalledTimes(2);
    expect(fetchTuyaAcs).toHaveBeenCalledTimes(2);
  });

  it("says when a brand has no devices", async () => {
    fetchTuyaAcs.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/No air conditioner found/)).toBeInTheDocument();
    expect(screen.queryByText(/No Aqara switches found/)).not.toBeInTheDocument();
  });

  it("shows a rooms load error with a retry", async () => {
    firestore.refuse = new Error("Missing permissions");
    const user = userEvent.setup();
    renderPage();
    const alert = await screen.findByText("Missing permissions");

    firestore.refuse = null;
    await user.click(within(alert.parentElement).getByRole("button", { name: "Refresh" }));
    expect(await screen.findByText(/No rooms yet/)).toBeInTheDocument();
  });

  it("says so when a change is refused", async () => {
    firestore.data = { rooms: { a: { name: "Bedroom" } }, assignments: { "aqara:d1:1": "a" } };
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Lamp");
    await edit(user, "Bedroom");
    const remove = screen.getByRole("button", { name: "Remove Lamp from Bedroom" });
    firestore.refuse = new Error("Missing permissions");
    await user.click(remove);

    expect(await screen.findByText("Couldn't save the change. Try again.")).toBeInTheDocument();
    expect(within(await room("Bedroom")).getByText("Lamp")).toBeInTheDocument();
  });
});
