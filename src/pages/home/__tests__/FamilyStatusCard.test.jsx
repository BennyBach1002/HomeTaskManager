import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { authReducer, setAuthUser } from "../../../store/authSlice";
import {
  membersReducer,
  setMembers,
  setMembersError,
} from "../../../store/membersSlice";
import { FamilyStatusCard } from "../FamilyStatusCard";

const member = (id, displayName) => ({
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
    ).toEqual(["SSam", "AAn", "BBinh", "CChi", "Uu5"]);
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
