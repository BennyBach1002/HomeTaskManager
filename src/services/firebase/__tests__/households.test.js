import { beforeEach, describe, expect, it, vi } from "vitest";

// The test plays the Firestore snapshot listener and records what a batch would write.
const snapshot = vi.hoisted(() => ({ next: null }));
const batches = vi.hoisted(() => []);
const client = vi.hoisted(() => ({ auth: { currentUser: null }, db: {} }));

vi.mock("firebase/firestore", () => ({
  addDoc: vi.fn(),
  arrayRemove: vi.fn((value) => ({ arrayRemove: value })),
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  deleteField: vi.fn(() => "deleted"),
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
  writeBatch: vi.fn(() => {
    const batch = {
      updates: [],
      committed: false,
      update(ref, data) {
        batch.updates.push([ref, data]);
      },
      async commit() {
        batch.committed = true;
      },
    };
    batches.push(batch);
    return batch;
  }),
}));
vi.mock("../client", () => client);
vi.mock("../utils", () => ({ logError: vi.fn() }));

import { onSnapshot, writeBatch } from "firebase/firestore";
import { observeHousehold, removeHouseholdMember } from "../households";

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

describe("removeHouseholdMember", () => {
  beforeEach(() => {
    batches.length = 0;
    vi.mocked(writeBatch).mockClear();
    client.auth.currentUser = { uid: "admin-1" };
  });

  it("clears the member's household, role and status and drops them from memberIds in one commit", async () => {
    await removeHouseholdMember("h1", "member-2");

    expect(batches).toHaveLength(1);
    expect(batches[0].committed).toBe(true);
    expect(batches[0].updates).toEqual([
      ["users/member-2", { householdId: null, role: "member", status: "deleted", lights: "deleted" }],
      ["households/h1", { memberIds: { arrayRemove: "member-2" } }],
    ]);
  });

  it("passes on a failed commit, such as permission-denied", async () => {
    const denied = Object.assign(new Error("denied"), { code: "permission-denied" });
    vi.mocked(writeBatch).mockImplementationOnce(() => {
      const batch = { updates: [], update: vi.fn(), commit: vi.fn().mockRejectedValue(denied) };
      batches.push(batch);
      return batch;
    });

    await expect(removeHouseholdMember("h1", "member-2")).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it.each([
    ["no household id", "", "member-2"],
    ["no member id", "h1", ""],
    ["the signed-in user", "h1", "admin-1"],
  ])("refuses %s and writes nothing", async (_case, householdId, memberId) => {
    await expect(removeHouseholdMember(householdId, memberId)).rejects.toThrow();
    expect(writeBatch).not.toHaveBeenCalled();
  });

  it("refuses when nobody is signed in and writes nothing", async () => {
    client.auth.currentUser = null;
    await expect(removeHouseholdMember("h1", "member-2")).rejects.toThrow();
    expect(writeBatch).not.toHaveBeenCalled();
  });
});
