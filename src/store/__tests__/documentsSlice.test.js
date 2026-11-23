import { describe, expect, it } from "vitest";
import {
  documentsReducer as reducer,
  clearDocuments,
  setDocuments,
  setDocumentsError,
  setDocumentsLoading,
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

  it("setDocuments replaces the list and stops loading", () => {
    expect(loaded).toMatchObject({ loading: false, error: null });
    expect(loaded.items.map((d) => d.id)).toEqual(["1", "2"]);
    const next = reducer(loaded, setDocuments([{ id: "3", title: "New" }]));
    expect(next.items.map((d) => d.id)).toEqual(["3"]);
  });

  it("setDocumentsLoading starts loading and clears the error", () => {
    const failed = reducer(loaded, setDocumentsError("nope"));
    expect(reducer(failed, setDocumentsLoading())).toMatchObject({ loading: true, error: null });
  });

  it("setDocumentsError stores the error and stops loading", () => {
    expect(reducer(undefined, setDocumentsError("nope"))).toMatchObject({ error: "nope", loading: false });
  });

  it("clearDocuments empties the list and returns to loading", () => {
    expect(reducer(loaded, clearDocuments())).toEqual({ items: [], loading: true, error: null });
  });
});
