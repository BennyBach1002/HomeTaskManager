import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase.
vi.mock("../../../services/firebase", () => ({ updateMyStatus: vi.fn() }));

import { updateMyStatus } from "../../../services/firebase";

import { authReducer, setAuthUser } from "../../../store/authSlice";
import {
  membersReducer,
  setMembers,
  setMembersError,
} from "../../../store/membersSlice";
import { FamilyStatusCard } from "../FamilyStatusCard";

const member = (id, displayName, status = null) => ({
  status,
  id,
  displayName,
  email: `${id}@example.test`,
  role: "member",
  profilePicture: null,
});

function renderCard({ action, role = "member" } = {}) {
  const store = configureStore({
    reducer: { auth: authReducer, members: membersReducer },
  });
  store.dispatch(setAuthUser({ uid: "u1", role, householdId: "home-1" }));
  if (action) store.dispatch(action);
  render(
    <Provider store={store}>
      <MemoryRouter>
        <FamilyStatusCard />
      </MemoryRouter>
    </Provider>,
  );
}

describe("FamilyStatusCard", () => {
  it("shows a loading state until members arrive", () => {
    renderCard();

    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  it("shows the error with a retry", () => {
    renderCard({ action: setMembersError("Missing permissions") });

    expect(screen.getByRole("alert").textContent).toContain(
      "Missing permissions",
    );
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("lists every member, the signed-in one first", () => {
    renderCard({
      action: setMembers([
        member("u2", "Binh"),
        member("u3", "An"),
        member("u1", "Sam"),
        member("u4", "Chi"),
        member("u5", ""),
      ]),
    });

    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual([
      "SSamNo status yetSet your status",
      "AAnNo status yet",
      "BBinhNo status yet",
      "CChiNo status yet",
      "Uu5No status yet",
    ]);
    expect(screen.queryByText("Only you so far")).toBeNull();
  });

  it("asks an admin who is alone to invite someone", () => {
    renderCard({ action: setMembers([member("u1", "Sam")]), role: "admin" });

    expect(screen.getByText("Only you so far")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Invite someone" }).getAttribute("href"),
    ).toBe("/household-members");
  });

  it("offers a member who is alone the members page, not an invite", () => {
    renderCard({ action: setMembers([member("u1", "Sam")]) });

    expect(screen.getByRole("link", { name: "View members" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Invite someone" })).toBeNull();
  });
});

describe("FamilyStatusCard status", () => {
  beforeEach(() => {
    vi.mocked(updateMyStatus).mockReset().mockResolvedValue();
  });

  const two = (mine = null, theirs = null) =>
    setMembers([member("u1", "Sam", mine), member("u2", "Binh", theirs)]);

  const openPicker = async (user) =>
    user.click(screen.getByRole("button", { name: /Set your status/ }));

  it("shows the badge, note and age", () => {
    renderCard({
      action: two(null, {
        key: "away",
        note: "At the market",
        updatedAt: Date.now() - 5 * 60 * 1000,
      }),
    });

    expect(screen.getByText("Away")).toBeTruthy();
    expect(screen.getByText("At the market")).toBeTruthy();
    expect(screen.getByText("5 minutes ago")).toBeTruthy();
  });

  it("says when the server has not confirmed a status", () => {
    renderCard({ action: two({ key: "home", note: "", updatedAt: null }) });

    expect(screen.getByText("Not synced yet")).toBeTruthy();
  });

  it("lets only your own tile open the picker", () => {
    renderCard({ action: two() });

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent).toContain("Sam");
  });

  it("saves the chosen status and closes without waiting for the server", async () => {
    vi.mocked(updateMyStatus).mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    renderCard({ action: two() });

    await openPicker(user);
    expect(screen.getByRole("button", { name: "Save" }).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Busy" }));
    await user.type(screen.getByRole("textbox"), "Cooking");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(updateMyStatus).toHaveBeenCalledWith({ key: "busy", note: "Cooking" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("reports a rejected save", async () => {
    vi.mocked(updateMyStatus).mockRejectedValue(new Error("permission-denied"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    renderCard({ action: two() });

    await openPicker(user);
    await user.click(screen.getByRole("button", { name: "Home" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Could not save your status",
      ),
    );
  });
});
