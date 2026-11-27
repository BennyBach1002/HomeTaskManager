import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase. The test decides who is signed in and their household.
const auth = vi.hoisted(() => ({ change: null, profile: null }));

vi.mock("../services/firebase", () => ({
  observeAuthState: vi.fn((onChange) => {
    auth.change = onChange;
    return () => {};
  }),
  getUserProfile: vi.fn((uid) => auth.profile(uid)),
  ensureDueSoonNotification: vi.fn(),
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
  uploadProfilePicture: vi.fn(),
  INVITE_INVALID: "invite/invalid",
  INVITE_ALREADY_IN_HOUSEHOLD: "invite/already-in-household",
  joinHouseholdWithInvite: vi.fn(),
}));
vi.mock("../services/firebase/aiLogs.js", () => ({ observeAiLogs: vi.fn(() => () => {}) }));
vi.mock("../services/smarthome/aqara", () => ({
  fetchAqaraSwitches: vi.fn(async () => []),
  setAqaraSwitch: vi.fn(),
}));
// heic2any needs a browser Worker, which jsdom does not have.
vi.mock("../services/images/heic.js", () => ({
  isHeicFile: vi.fn(),
  convertHeicToJpeg: vi.fn(),
}));

import { App } from "../App";
import {
  joinHouseholdWithInvite,
  observeDocuments,
  observeExpenses,
  observeHouseholdMembers,
  observeTasks,
} from "../services/firebase";
import { fetchAqaraSwitches } from "../services/smarthome/aqara";

const NO_HOUSEHOLD = "You are not in a household yet";

async function openAs(path, householdId) {
  window.history.pushState({}, "", path);
  auth.profile = async (uid) => ({ id: uid, email: "new@example.com", householdId });
  render(<App />);
  await act(() => auth.change({ uid: "user-1" }));
}

const navLinks = () =>
  within(screen.getByRole("navigation", { name: "Main navigation" }))
    .getAllByRole("link")
    .map((link) => link.textContent);

beforeEach(() => vi.clearAllMocks());
afterEach(() => window.history.pushState({}, "", "/"));

describe("a signed-in user with no household", () => {
  it("sees Home as a screen that asks for an invitation code", async () => {
    await openAs("/", null);

    expect(await screen.findByRole("heading", { name: NO_HOUSEHOLD })).toBeInTheDocument();
    expect(screen.getByText("Signed in as new@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
  });

  it("gets only Home and Profile in the navigation", async () => {
    await openAs("/", null);
    await screen.findByRole("heading", { name: NO_HOUSEHOLD });

    expect(navLinks()).toEqual(["Home", "Profile"]);
  });

  it("loads no household data and no smart home switches", async () => {
    await openAs("/", null);
    await screen.findByRole("heading", { name: NO_HOUSEHOLD });

    expect(observeTasks).not.toHaveBeenCalled();
    expect(fetchAqaraSwitches).not.toHaveBeenCalled();
  });

  it.each([
    "/tasks",
    "/tasks/t1",
    "/documents",
    "/document/d1",
    "/chat",
    "/finance",
    "/electricity",
    "/water",
    "/smart-home",
    "/notifications",
    "/household-members",
  ])("is sent from %s to Home", async (path) => {
    await openAs(path, null);

    expect(await screen.findByRole("heading", { name: NO_HOUSEHOLD })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });

  it("keeps Profile, without links to household pages", async () => {
    await openAs("/profile", null);

    expect(await screen.findByRole("link", { name: /Reset password/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Household members/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Notifications/ })).not.toBeInTheDocument();
  });

  it("gets the full Home, navigation and household listeners after joining, without a reload", async () => {
    const user = userEvent.setup();
    joinHouseholdWithInvite.mockResolvedValue("home-7");
    await openAs("/", null);

    await user.click(await screen.findByRole("button", { name: "Enter invitation code" }));
    const join = screen.getByRole("button", { name: "Join" });
    expect(join).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Invitation code" }), "ABCDE23456");
    await user.click(join);

    await waitFor(() =>
      expect(navLinks()).toEqual(["Home", "Tasks", "Documents", "Chat", "Profile"]),
    );
    expect(screen.queryByRole("heading", { name: NO_HOUSEHOLD })).not.toBeInTheDocument();
    for (const observe of [observeTasks, observeDocuments, observeExpenses, observeHouseholdMembers]) {
      expect(observe).toHaveBeenCalledWith("home-7", expect.any(Function), expect.any(Function));
    }
    expect(fetchAqaraSwitches).toHaveBeenCalled();
  });

  it("can close the code card", async () => {
    const user = userEvent.setup();
    await openAs("/", null);

    await user.click(await screen.findByRole("button", { name: "Enter invitation code" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("textbox", { name: "Invitation code" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enter invitation code" })).toBeInTheDocument();
  });
});

describe("a household member", () => {
  it("never sees the no-household screen while the profile loads", async () => {
    let resolveProfile;
    window.history.pushState({}, "", "/");
    auth.profile = () => new Promise((resolve) => (resolveProfile = resolve));
    render(<App />);
    await act(() => {
      auth.change({ uid: "member-1" });
    });

    expect(screen.getByRole("status", { name: "Checking sign-in" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: NO_HOUSEHOLD })).not.toBeInTheDocument();

    await act(() => resolveProfile({ id: "member-1", householdId: "home-1" }));
    // Home waits for the tasks listener, which this test never answers.
    await waitFor(() => expect(navLinks()).toHaveLength(5));
    expect(screen.queryByRole("heading", { name: NO_HOUSEHOLD })).not.toBeInTheDocument();
  });

  it("keeps the full navigation and every route", async () => {
    await openAs("/documents", "home-1");

    await waitFor(() => expect(window.location.pathname).toBe("/documents"));
    expect(navLinks()).toEqual(["Home", "Tasks", "Documents", "Chat", "Profile"]);
    expect(observeTasks).toHaveBeenCalledWith("home-1", expect.any(Function), expect.any(Function));
  });

  it("keeps the household links on Profile", async () => {
    await openAs("/profile", "home-1");

    expect(await screen.findByRole("link", { name: /Household members/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Notifications/ })).toBeInTheDocument();
  });
});
