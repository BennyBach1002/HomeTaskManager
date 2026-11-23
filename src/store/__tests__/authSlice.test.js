import { describe, expect, it } from "vitest";
import { authReducer as reducer, clearAuthError, clearAuthUser, setAuthError, setAuthLoading, selectIsAdmin, setAuthUser } from "../authSlice";

const initial = reducer(undefined, { type: "@@init" });

describe("auth slice", () => {
  it("starts loading with no user", () => {
    expect(initial).toEqual({ user: null, status: "loading", error: null });
  });

  it("keeps only known fields and applies defaults", () => {
    const state = reducer(initial, setAuthUser({ uid: "u1", secret: "x" }));
    expect(state.user).toEqual({
      uid: "u1",
      email: null,
      role: "member",
      householdId: null,
      displayName: null,
      profilePicture: null,
      emailVerified: false,
    });
    expect(state.status).toBe("authenticated");
  });

  it("keeps provided values and coerces emailVerified", () => {
    const state = reducer(
      initial,
      setAuthUser({ uid: "u1", email: "a@b.c", role: "admin", householdId: "h", emailVerified: 1 }),
    );
    expect(state.user).toMatchObject({
      email: "a@b.c",
      role: "admin",
      householdId: "h",
      emailVerified: true,
    });
  });

  it("setAuthUser(null) means unauthenticated", () => {
    expect(reducer(initial, setAuthUser(null))).toEqual({
      user: null,
      status: "unauthenticated",
      error: null,
    });
  });

  it("clearAuthUser signs out", () => {
    const signedIn = reducer(initial, setAuthUser({ uid: "u1" }));
    expect(reducer(signedIn, clearAuthUser())).toEqual({
      user: null,
      status: "unauthenticated",
      error: null,
    });
  });

  it("setAuthError records the error", () => {
    expect(reducer(initial, setAuthError("bad"))).toMatchObject({ status: "error", error: "bad" });
  });

  it("clearAuthError restores the status from the user", () => {
    const signedIn = reducer(initial, setAuthUser({ uid: "u1" }));
    const errored = reducer(signedIn, setAuthError("bad"));
    expect(reducer(errored, clearAuthError())).toMatchObject({ status: "authenticated", error: null });

    const anon = reducer(reducer(initial, setAuthUser(null)), setAuthError("bad"));
    expect(reducer(anon, clearAuthError()).status).toBe("unauthenticated");
  });

  it("setAuthLoading resets the error", () => {
    const state = reducer(reducer(initial, setAuthError("bad")), setAuthLoading());
    expect(state).toMatchObject({ status: "loading", error: null });
  });
});

describe("selectIsAdmin", () => {
  const stateFor = (user) => ({ auth: { user } });

  it("is true only for an admin user", () => {
    expect(selectIsAdmin(stateFor({ uid: "u1", role: "admin" }))).toBe(true);
    expect(selectIsAdmin(stateFor({ uid: "u1", role: "member" }))).toBe(false);
  });

  it("is false when nobody is signed in", () => {
    expect(selectIsAdmin(stateFor(null))).toBe(false);
  });
});
