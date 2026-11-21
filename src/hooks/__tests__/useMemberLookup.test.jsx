import { renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import { useMemberLookup } from "../useMemberLookup";

const render = ({ byId, user }) => {
  const store = configureStore({
    reducer: {
      members: (state = { byId }) => state,
      auth: (state = { user }) => state,
    },
  });
  const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
  return renderHook(() => useMemberLookup(), { wrapper }).result.current;
};

describe("useMemberLookup", () => {
  const user = { uid: "me", displayName: "Me" };

  it("finds a household member by uid", () => {
    const lookup = render({ byId: { u2: { id: "u2", displayName: "Sam" } }, user });
    expect(lookup("u2").displayName).toBe("Sam");
  });

  it("falls back to the signed-in user when their entry is missing", () => {
    const lookup = render({ byId: {}, user });
    expect(lookup("me")).toBe(user);
  });

  it("returns null for an unknown uid or no uid", () => {
    const lookup = render({ byId: {}, user });
    expect(lookup("nobody")).toBeNull();
    expect(lookup(null)).toBeNull();
    expect(lookup(undefined)).toBeNull();
  });
});
