import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase.
vi.mock("../../../services/firebase/index.js", () => ({
  INVITE_INVALID: "invite/invalid",
  INVITE_ALREADY_IN_HOUSEHOLD: "invite/already-in-household",
  INVITE_EMAIL_UNVERIFIED: "invite/email-unverified",
  joinHouseholdWithInvite: vi.fn(),
}));
vi.mock("../../../components/BottomNav", () => ({ BottomNav: () => null }));

import { joinHouseholdWithInvite } from "../../../services/firebase/index.js";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { NoHouseholdPage } from "../NoHouseholdPage";

const INVALID =
  "This code does not work. It may be mistyped, expired or already used. Ask your admin for a new one.";
const failure = (code) => Object.assign(new Error("failed"), { code });

function renderPage() {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch(setAuthUser({ uid: "new-1", email: "new@example.com", householdId: null }));
  render(
    <Provider store={store}>
      <NoHouseholdPage />
    </Provider>,
  );
  return store;
}

async function enterCode(user, code = "abcde-23456") {
  await user.click(screen.getByRole("button", { name: "Enter invitation code" }));
  await user.type(screen.getByRole("textbox", { name: "Invitation code" }), code);
  await user.click(screen.getByRole("button", { name: "Join" }));
}

function deferred() {
  let resolve;
  const promise = new Promise((res) => (resolve = res));
  return { promise, resolve };
}

describe("NoHouseholdPage joining with a code", () => {
  beforeEach(() => vi.clearAllMocks());

  it("joins with the typed code and puts the user in the household as a member", async () => {
    const user = userEvent.setup();
    const write = deferred();
    joinHouseholdWithInvite.mockReturnValue(write.promise);
    const store = renderPage();

    await enterCode(user);

    expect(joinHouseholdWithInvite).toHaveBeenCalledWith("abcde-23456");
    expect(screen.getByRole("button", { name: "Joining…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    write.resolve("home-9");
    await vi.waitFor(() => expect(store.getState().auth.user.householdId).toBe("home-9"));
    expect(store.getState().auth.user.role).toBe("member");
  });

  it.each([
    ["invite/invalid", INVALID],
    ["invite/already-in-household", "This account is already in a household. Refresh to open it."],
    [
      "permission-denied",
      "Firebase denied joining. The household may already have 10 members. Ask your admin.",
    ],
    ["unavailable", "Could not join. Check your connection and try again."],
  ])("shows one message for %s and stays out of a household", async (code, message) => {
    const user = userEvent.setup();
    joinHouseholdWithInvite.mockRejectedValue(failure(code));
    const store = renderPage();

    await enterCode(user);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(store.getState().auth.user.householdId).toBeNull();
    expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
  });

  it("offers Retry only after a failure that is not about the code", async () => {
    const user = userEvent.setup();
    joinHouseholdWithInvite.mockRejectedValueOnce(failure("invite/invalid"));
    renderPage();

    await enterCode(user);
    await screen.findByText(INVALID);
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("retries the same code after a network failure", async () => {
    const user = userEvent.setup();
    joinHouseholdWithInvite
      .mockRejectedValueOnce(failure("unavailable"))
      .mockResolvedValueOnce("home-9");
    const store = renderPage();

    await enterCode(user);
    await user.click(await screen.findByRole("button", { name: "Retry" }));

    expect(joinHouseholdWithInvite).toHaveBeenNthCalledWith(2, "abcde-23456");
    await vi.waitFor(() => expect(store.getState().auth.user.householdId).toBe("home-9"));
  });

  it("clears the message when the code is edited", async () => {
    const user = userEvent.setup();
    joinHouseholdWithInvite.mockRejectedValue(failure("invite/invalid"));
    renderPage();

    await enterCode(user);
    await screen.findByText(INVALID);
    await user.type(screen.getByRole("textbox", { name: "Invitation code" }), "X");

    expect(screen.queryByText(INVALID)).not.toBeInTheDocument();
  });

  it("closes the card and forgets the code on Cancel", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Enter invitation code" }));
    await user.type(screen.getByRole("textbox", { name: "Invitation code" }), "ABC");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Enter invitation code" }));

    expect(screen.getByRole("textbox", { name: "Invitation code" })).toHaveValue("");
    expect(joinHouseholdWithInvite).not.toHaveBeenCalled();
  });
});
