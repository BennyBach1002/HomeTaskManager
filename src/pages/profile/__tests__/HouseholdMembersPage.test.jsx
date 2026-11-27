import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase.
vi.mock("../../../services/firebase/index.js", () => ({
  removeHouseholdMember: vi.fn(),
  updateHouseholdMemberRole: vi.fn(),
  observeHouseholdInvites: vi.fn(() => () => {}),
  createInvite: vi.fn(),
  cancelInvite: vi.fn(),
  formatInviteCode: (code) => code,
}));
vi.mock("../../../components/BottomNav", () => ({ BottomNav: () => null }));

import {
  removeHouseholdMember,
  updateHouseholdMemberRole,
} from "../../../services/firebase/index.js";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { membersReducer, setMembers } from "../../../store/membersSlice";
import { HouseholdMembersPage } from "../HouseholdMembersPage";

const MEMBERS = [
  { id: "u-admin", displayName: "Alex", email: "alex@example.com", role: "admin" },
  { id: "u-bao", displayName: "Bao", email: "bao@example.com", role: "member" },
  { id: "u-chi", displayName: "Chi", email: "chi@example.com", role: "admin" },
];

function renderPage({ uid = "u-admin", role = "admin" } = {}) {
  const store = configureStore({
    reducer: { auth: authReducer, members: membersReducer },
  });
  store.dispatch(setAuthUser({ uid, role, householdId: "home-1", displayName: "Me" }));
  store.dispatch(setMembers(MEMBERS));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <HouseholdMembersPage />
      </MemoryRouter>
    </Provider>,
  );
}

const removeButton = (name) =>
  screen.getByRole("button", { name: `Remove ${name} from the household` });

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("HouseholdMembersPage removing a member", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it("gives an admin a remove action on every row except their own", () => {
    renderPage();
    expect(removeButton("Bao")).toBeEnabled();
    expect(removeButton("Chi")).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Remove Alex from the household" }),
    ).not.toBeInTheDocument();
  });

  it("gives a member no remove action", () => {
    renderPage({ uid: "u-bao", role: "member" });
    expect(screen.queryByRole("button", { name: /^Remove / })).not.toBeInTheDocument();
  });

  it("names the person in the confirm step and writes nothing on cancel", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(removeButton("Bao"));
    const dialog = screen.getByRole("dialog", { name: "Remove member?" });
    expect(within(dialog).getByText(/^Remove Bao from the household\?/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(removeHouseholdMember).not.toHaveBeenCalled();
    expect(removeButton("Bao")).toBeEnabled();
  });

  it("removes the confirmed member and blocks other changes until it settles", async () => {
    const user = userEvent.setup();
    const write = deferred();
    removeHouseholdMember.mockReturnValue(write.promise);
    renderPage();

    await user.click(removeButton("Bao"));
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(removeHouseholdMember).toHaveBeenCalledWith("home-1", "u-bao");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Removing…")).toBeInTheDocument();
    expect(removeButton("Chi")).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Change Chi role to Member" })).toBeDisabled();

    write.resolve();
    await vi.waitFor(() => expect(screen.queryByText("Removing…")).not.toBeInTheDocument());
    expect(removeButton("Chi")).toBeEnabled();
    expect(screen.queryByText(/Could not remove|Firebase denied/)).not.toBeInTheDocument();
  });

  it("blocks removal while a role change is saving", async () => {
    const user = userEvent.setup();
    const write = deferred();
    updateHouseholdMemberRole.mockReturnValue(write.promise);
    renderPage();

    await user.click(screen.getByRole("checkbox", { name: "Change Bao role to Admin" }));
    expect(removeButton("Bao")).toBeDisabled();
    expect(removeButton("Chi")).toBeDisabled();

    write.resolve();
    await vi.waitFor(() => expect(removeButton("Chi")).toBeEnabled());
  });

  it("says Firebase denied the removal on permission-denied", async () => {
    const user = userEvent.setup();
    removeHouseholdMember.mockRejectedValue(
      Object.assign(new Error("denied"), { code: "permission-denied" }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderPage();

    await user.click(removeButton("Bao"));
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(
      await screen.findByText(
        "Firebase denied removing Bao. Firestore security rules must also allow it.",
      ),
    ).toBeInTheDocument();
    expect(removeButton("Bao")).toBeEnabled();
  });

  it("asks to try again on any other failure", async () => {
    const user = userEvent.setup();
    removeHouseholdMember.mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderPage();

    await user.click(removeButton("Chi"));
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(
      await screen.findByText("Could not remove Chi. Please try again."),
    ).toBeInTheDocument();
  });
});
