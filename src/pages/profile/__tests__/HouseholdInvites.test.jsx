import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase. The test plays the invites listener.
const listeners = vi.hoisted(() => []);
vi.mock("../../../services/firebase/index.js", () => ({
  removeHouseholdMember: vi.fn(),
  updateHouseholdMemberRole: vi.fn(),
  observeHouseholdInvites: vi.fn((householdId, onChange, onError) => {
    listeners.push({ householdId, onChange, onError });
    return () => {};
  }),
  createInvite: vi.fn(),
  cancelInvite: vi.fn(),
  formatInviteCode: (code) => `${code.slice(0, 5)}-${code.slice(5)}`,
}));
vi.mock("../../../components/BottomNav", () => ({ BottomNav: () => null }));

import {
  cancelInvite,
  createInvite,
  observeHouseholdInvites,
} from "../../../services/firebase/index.js";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { membersReducer, setMembers } from "../../../store/membersSlice";
import { HouseholdMembersPage } from "../HouseholdMembersPage";

const OPEN = [
  { code: "LATER23456", expiresAt: "2026-11-29T10:00:00.000Z" },
  { code: "SOONE23456", expiresAt: "2026-11-28T10:00:00.000Z" },
];
const failure = (code) => Object.assign(new Error("failed"), { code });

function renderPage({ role = "admin" } = {}) {
  const store = configureStore({
    reducer: { auth: authReducer, members: membersReducer },
  });
  store.dispatch(setAuthUser({ uid: "u-admin", role, householdId: "home-1" }));
  store.dispatch(setMembers([{ id: "u-admin", displayName: "Alex", email: "a@example.com", role }]));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <HouseholdMembersPage />
      </MemoryRouter>
    </Provider>,
  );
}

const lastListener = () => listeners.at(-1);
const sendInvites = (invites) => act(() => lastListener().onChange(invites));
const inviteButton = () => screen.getByRole("button", { name: "Invite someone" });

beforeEach(() => {
  vi.clearAllMocks();
  listeners.length = 0;
  window.scrollTo = vi.fn();
});
afterEach(() => {
  delete navigator.share;
});

describe("HouseholdMembersPage invitations", () => {
  it("is not shown to a member", () => {
    renderPage({ role: "member" });
    expect(screen.queryByRole("heading", { name: "Invitations" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Invite someone" })).not.toBeInTheDocument();
    expect(observeHouseholdInvites).not.toHaveBeenCalled();
  });

  it("shows loading until the listener answers, then the empty state", async () => {
    renderPage();
    expect(lastListener().householdId).toBe("home-1");
    expect(screen.getByRole("status", { name: "Loading invitations" })).toBeInTheDocument();

    await sendInvites([]);

    expect(screen.queryByRole("status", { name: "Loading invitations" })).not.toBeInTheDocument();
    expect(screen.getByText(/^No open codes\./)).toBeInTheDocument();
  });

  it("lists open codes with their expiry", async () => {
    renderPage();
    await sendInvites(OPEN);

    const rows = screen.getAllByRole("listitem").filter((row) => /Expires/.test(row.textContent));
    expect(rows.map((row) => within(row).getByText(/^[A-Z0-9]{5}-/).textContent)).toEqual([
      "LATER-23456",
      "SOONE-23456",
    ]);
    expect(within(rows[0]).getByText(/^Expires .*2026/)).toBeInTheDocument();
  });

  it("shows a load error with Retry, which listens again", async () => {
    const user = userEvent.setup();
    renderPage();
    await act(() => lastListener().onError(new Error("offline")));

    expect(screen.getByText("Could not load invitations: offline")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(observeHouseholdInvites).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status", { name: "Loading invitations" })).toBeInTheDocument();
    await sendInvites(OPEN);
    expect(screen.getByText("LATER-23456")).toBeInTheDocument();
  });

  it("creates a code, shows it and copies it", async () => {
    const user = userEvent.setup();
    createInvite.mockResolvedValue({ code: "NEWCD23456", expiresAt: "2026-11-29T10:00:00.000Z" });
    renderPage();
    await sendInvites([]);

    await user.click(inviteButton());

    expect(createInvite).toHaveBeenCalledWith("home-1");
    expect(await screen.findByText("NEWCD-23456")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await navigator.clipboard.readText()).toBe("NEWCD-23456");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("says so when copying fails", async () => {
    const user = userEvent.setup();
    createInvite.mockResolvedValue({ code: "NEWCD23456", expiresAt: "2026-11-29T10:00:00.000Z" });
    renderPage();
    await user.click(inviteButton());
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));

    await user.click(await screen.findByRole("button", { name: "Copy" }));

    expect(
      screen.getByText("Could not copy the code. Select it and copy it yourself."),
    ).toBeInTheDocument();
  });

  it.each([
    ["unavailable", "Could not create an invitation code. Please try again."],
    [
      "permission-denied",
      "Firebase denied creating the code. Firestore security rules must also allow it.",
    ],
  ])("says so when creating fails with %s", async (code, message) => {
    const user = userEvent.setup();
    createInvite.mockRejectedValue(failure(code));
    renderPage();

    await user.click(inviteButton());

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(inviteButton()).toBeEnabled();
  });

  it("offers no Share where the browser cannot share", async () => {
    const user = userEvent.setup();
    createInvite.mockResolvedValue({ code: "NEWCD23456", expiresAt: "2026-11-29T10:00:00.000Z" });
    renderPage();
    await user.click(inviteButton());
    await screen.findByText("NEWCD-23456");
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
  });

  it("shares the code and ignores a closed share sheet", async () => {
    const user = userEvent.setup();
    navigator.share = vi.fn().mockRejectedValue(Object.assign(new Error("closed"), { name: "AbortError" }));
    createInvite.mockResolvedValue({ code: "NEWCD23456", expiresAt: "2026-11-29T10:00:00.000Z" });
    renderPage();
    await user.click(inviteButton());

    await user.click(await screen.findByRole("button", { name: "Share" }));

    expect(navigator.share).toHaveBeenCalledWith({
      text: expect.stringContaining("NEWCD-23456"),
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("cancels a code only after the confirm step", async () => {
    const user = userEvent.setup();
    cancelInvite.mockResolvedValue();
    renderPage();
    await sendInvites(OPEN);

    await user.click(screen.getByRole("button", { name: "Cancel code SOONE-23456" }));
    let dialog = screen.getByRole("dialog", { name: "Cancel this code?" });
    expect(within(dialog).getByText(/^SOONE-23456 stops working/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Keep code" }));
    expect(cancelInvite).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel code SOONE-23456" }));
    dialog = screen.getByRole("dialog", { name: "Cancel this code?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel code" }));

    expect(cancelInvite).toHaveBeenCalledWith("SOONE23456");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says so when cancelling fails", async () => {
    const user = userEvent.setup();
    cancelInvite.mockRejectedValue(failure("unavailable"));
    renderPage();
    await sendInvites(OPEN);

    await user.click(screen.getByRole("button", { name: "Cancel code LATER-23456" }));
    await user.click(screen.getByRole("button", { name: "Cancel code" }));

    expect(
      await screen.findByText("Could not cancel the code. Please try again."),
    ).toBeInTheDocument();
  });
});
