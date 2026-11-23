import { describe, expect, it } from "vitest";
import { membersReducer as reducer, clearMembers, setMembers, setMembersError, setMembersLoading } from "../membersSlice";

describe("members slice", () => {
  it("starts loading with no members", () => {
    expect(reducer(undefined, { type: "@@init" })).toEqual({ byId: {}, loading: true, error: null });
  });

  it("indexes members by id", () => {
    const state = reducer(undefined, setMembers([{ id: "a", name: "A" }, { id: "b", name: "B" }]));
    expect(state.byId).toEqual({ a: { id: "a", name: "A" }, b: { id: "b", name: "B" } });
    expect(state.loading).toBe(false);
  });

  it("tracks loading and error", () => {
    const failed = reducer(undefined, setMembersError("bad"));
    expect(failed).toMatchObject({ error: "bad", loading: false });
    expect(reducer(failed, setMembersLoading())).toMatchObject({ error: null, loading: true });
  });

  it("clearMembers empties without loading", () => {
    const state = reducer(reducer(undefined, setMembers([{ id: "a" }])), clearMembers());
    expect(state).toEqual({ byId: {}, loading: false, error: null });
  });
});
