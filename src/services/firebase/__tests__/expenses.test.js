import { beforeEach, describe, expect, it, vi } from "vitest";

// An in-memory Firestore, enough for the bill payment batch.
const store = vi.hoisted(() => new Map());
let nextId = 0;

vi.mock("firebase/firestore", () => ({
  collection: (_db, name) => ({ name }),
  doc: (first, name, id) =>
    name ? { path: `${name}/${id}`, id } : { path: `${first.name}/e${++nextId}`, id: `e${nextId}` },
  getDoc: async (ref) => ({
    id: ref.id,
    exists: () => store.has(ref.path),
    data: () => store.get(ref.path),
  }),
  writeBatch: () => {
    const writes = [];
    return {
      set: (ref, data) => writes.push(() => store.set(ref.path, data)),
      update: (ref, data) =>
        writes.push(() => store.set(ref.path, { ...store.get(ref.path), ...data })),
      delete: (ref) => writes.push(() => store.delete(ref.path)),
      commit: async () => writes.forEach((write) => write()),
    };
  },
  deleteDoc: async (ref) => store.delete(ref.path),
  serverTimestamp: () => "server-time",
  Timestamp: class {
    static fromDate(date) {
      return { toDate: () => date };
    }
  },
  onSnapshot: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  updateDoc: vi.fn(),
}));
vi.mock("../client", () => ({ db: {} }));

import { deleteExpense, markDocumentPaid } from "../expenses";

const bill = (extra) => ({
  id: "d1",
  householdId: "h1",
  category: "utility",
  dueDate: "2026-12-05",
  billingPeriodStart: "2026-12-01",
  billingPeriodEnd: "2026-12-31",
  isPaid: false,
  ...extra,
});
const payment = {
  amount: 100,
  paidAt: "2026-11-26",
  coverageStart: "2026-12-01",
  coverageEnd: "2026-12-31",
};
const saved = () => store.get("documents/d1");
const current = () => ({ id: "d1", ...saved() });

async function pay(document) {
  const { expenseId } = await markDocumentPaid(document, payment, { createdBy: "u1" });
  return expenseId;
}

describe("deleting a bill payment", () => {
  beforeEach(() => store.clear());

  it.each(["one-time", "monthly"])("reopens a %s bill", async (billingCycle) => {
    const before = bill({ billingCycle });
    store.set("documents/d1", before);
    const expenseId = await pay(before);

    await deleteExpense(expenseId);

    expect(store.has(`expenses/${expenseId}`)).toBe(false);
    expect(saved()).toMatchObject({
      dueDate: "2026-12-05",
      billingPeriodStart: "2026-12-01",
      billingPeriodEnd: "2026-12-31",
      isPaid: false,
      lastPaidAt: null,
    });
  });

  it("leaves the bill alone when a later payment exists, then undoes in order", async () => {
    store.set("documents/d1", bill({ billingCycle: "monthly" }));
    const first = await pay(current());
    const second = await pay(current());
    const afterBoth = saved().dueDate;

    await deleteExpense(first);
    expect(saved().dueDate).toBe(afterBoth);

    await deleteExpense(second);
    expect(saved().dueDate).toBe("2027-01-05");
  });

  it("only removes a payment recorded before bills remembered their state", async () => {
    store.set("documents/d1", bill({ billingCycle: "one-time", isPaid: true, dueDate: null }));
    store.set("expenses/old", { source: { type: "document", id: "d1" } });

    await deleteExpense("old");

    expect(store.has("expenses/old")).toBe(false);
    expect(saved()).toMatchObject({ isPaid: true, dueDate: null });
  });
});
