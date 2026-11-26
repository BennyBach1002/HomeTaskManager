import { beforeEach, describe, expect, it, vi } from "vitest";

const setDoc = vi.hoisted(() => vi.fn());

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: () => ({ id: "d1" }),
  setDoc,
  deleteDoc: vi.fn(),
  onSnapshot: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  serverTimestamp: () => "server-time",
}));
vi.mock("firebase/storage", () => ({
  ref: vi.fn(),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn(),
}));
vi.mock("../client", () => ({ db: {}, storage: {} }));

import { createDocument } from "../documents";

const create = (billingCycle) =>
  createDocument({
    householdId: "h1",
    createdBy: "u1",
    title: "Internet",
    category: "utility",
    billingCycle,
    dueDate: "2026-12-15",
    isPaid: true,
  });

describe("creating a bill that is already paid", () => {
  beforeEach(() => setDoc.mockClear());

  it("keeps the next due date of a recurring bill", async () => {
    const created = await create("monthly");

    expect(setDoc.mock.calls[0][1].dueDate).toBe("2026-12-15");
    expect(created.dueDate).toBe("2026-12-15");
  });

  it("gives a one-time bill no due date", async () => {
    const created = await create("one-time");

    expect(setDoc.mock.calls[0][1].dueDate).toBeNull();
    expect(created.dueDate).toBeNull();
  });
});
