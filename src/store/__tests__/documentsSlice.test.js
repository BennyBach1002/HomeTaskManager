import { describe, expect, it } from "vitest";
import reducer, {
  addDocument,
  clearDocuments,
  patchDocument,
  removeDocument,
  setDocuments,
  setDocumentsError,
} from "../documentsSlice";

const loaded = reducer(
  undefined,
  setDocuments([
    { id: "1", title: "Lease" },
    { id: "2", title: "Warranty" },
  ]),
);

describe("documents slice", () => {
  it("starts empty and loading", () => {
    expect(reducer(undefined, { type: "@@init" })).toEqual({ items: [], loading: true, error: null });
  });

  it("setDocuments stops loading", () => {
    expect(loaded).toMatchObject({ loading: false, error: null });
    expect(loaded.items).toHaveLength(2);
  });

  it("addDocument puts the new document first", () => {
    const state = reducer(loaded, addDocument({ id: "3", title: "New" }));
    expect(state.items.map((d) => d.id)).toEqual(["3", "1", "2"]);
  });

  it("addDocument replaces an existing id instead of duplicating", () => {
    const state = reducer(loaded, addDocument({ id: "2", title: "Updated" }));
    expect(state.items.map((d) => d.id)).toEqual(["2", "1"]);
    expect(state.items[0].title).toBe("Updated");
  });

  it("patchDocument merges changes into one document", () => {
    const state = reducer(loaded, patchDocument({ id: "1", changes: { title: "Lease 2" } }));
    expect(state.items[0]).toEqual({ id: "1", title: "Lease 2" });
    expect(state.items[1].title).toBe("Warranty");
  });

  it("patchDocument ignores unknown ids", () => {
    expect(reducer(loaded, patchDocument({ id: "x", changes: { title: "?" } }))).toEqual(loaded);
  });

  it("removeDocument deletes by id", () => {
    expect(reducer(loaded, removeDocument("1")).items.map((d) => d.id)).toEqual(["2"]);
  });

  it("setDocumentsError stores the error and stops loading", () => {
    expect(reducer(undefined, setDocumentsError("nope"))).toMatchObject({ error: "nope", loading: false });
  });

  it("clearDocuments resets to loading", () => {
    expect(reducer(loaded, clearDocuments())).toEqual({ items: [], loading: true, error: null });
  });
});
