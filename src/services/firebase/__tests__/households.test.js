import { describe, expect, it, vi } from "vitest";

// The test plays the Firestore snapshot listener.
const snapshot = vi.hoisted(() => ({ next: null }));

vi.mock("firebase/firestore", () => ({
  addDoc: vi.fn(),
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn((db, ...path) => path.join("/")),
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn((ref, next) => {
    snapshot.next = next;
    return () => {};
  }),
  query: vi.fn(),
  serverTimestamp: vi.fn(),
  where: vi.fn(),
}));
vi.mock("../client", () => ({ db: {} }));

import { onSnapshot } from "firebase/firestore";
import { observeHousehold } from "../households";

const record = (data) => ({ id: "h1", exists: () => data !== undefined, data: () => data });

function observe() {
  const onChange = vi.fn();
  observeHousehold("h1", onChange);
  return onChange;
}

describe("observeHousehold", () => {
  it("listens to households/{id}", () => {
    observe();
    expect(onSnapshot).toHaveBeenCalledWith("households/h1", expect.any(Function), expect.any(Function));
  });

  it("sends the trimmed name", () => {
    const onChange = observe();
    snapshot.next(record({ name: "  Maple House ", address: "secret" }));
    expect(onChange).toHaveBeenCalledWith({ id: "h1", name: "Maple House" });
  });

  it.each([[{}], [{ name: "" }], [{ name: "   " }], [{ name: 42 }]])(
    "sends a null name for %j",
    (data) => {
      const onChange = observe();
      snapshot.next(record(data));
      expect(onChange).toHaveBeenCalledWith({ id: "h1", name: null });
    },
  );

  it("sends null when the record does not exist", () => {
    const onChange = observe();
    snapshot.next(record(undefined));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
