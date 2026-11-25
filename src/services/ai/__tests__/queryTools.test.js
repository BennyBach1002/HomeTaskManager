import { describe, expect, it } from "vitest";
import { MAX_RESULTS, runReadTool } from "../queryTools";

const loaded = (items) => ({ items, loading: false, error: null });

const state = {
  tasks: loaded([
    { id: "t1", title: "Trả tiền điện", status: "pending", assignedTo: null, dueDate: new Date(2026, 11, 5).toISOString() },
    { id: "t2", title: "Mow lawn", status: "completed", assignedTo: "u1", dueDate: null },
  ]),
  documents: loaded([
    { id: "d1", title: "Internet", category: "utility", provider: "VNPT", referenceNumber: "AB-9", billingCycle: "monthly", dueDate: "2026-12-20", images: [{ downloadUrl: "https://example.test/x" }] },
    { id: "d2", title: "Fridge", category: "warranty", billingCycle: "one-time", amount: 100, isPaid: true },
  ]),
  expenses: loaded([
    { id: "e1", amount: 300000, category: "utilities", paidAt: new Date(2026, 10, 3).toISOString(), note: "wifi", coverageStart: "2026-11-01", coverageEnd: "2027-01-31" },
    { id: "e2", amount: 50000, category: "pets", paidAt: new Date(2026, 9, 10).toISOString(), note: "cat food" },
  ]),
};

const run = (name, input, from = state) => {
  const result = runReadTool(name, input, from);
  return result.isError ? result : JSON.parse(result.content);
};
const ids = (result) => result.items.map((item) => item.id);

describe("search tools", () => {
  it("finds Vietnamese text typed without accents", () => {
    expect(ids(run("search_tasks", { text: "tien dien" }))).toEqual(["t1"]);
    expect(ids(run("search_tasks", { text: "tiền điện" }))).toEqual(["t1"]);
  });

  it("filters tasks by status, assignee and due date", () => {
    expect(ids(run("search_tasks", { status: "completed" }))).toEqual(["t2"]);
    expect(ids(run("search_tasks", { assigneeId: "none" }))).toEqual(["t1"]);
    expect(ids(run("search_tasks", { dueFrom: "2026-12-05", dueTo: "2026-12-05" }))).toEqual(["t1"]);
  });

  it("searches document details and never returns image links", () => {
    const result = run("search_documents", { text: "vnpt ab-9" });
    expect(ids(result)).toEqual(["d1"]);
    expect(result.items[0].images).toBeUndefined();
    expect(ids(run("search_documents", { unpaidOnly: true }))).toEqual(["d1"]);
  });

  it("totals every matching expense and filters by paid date", () => {
    const result = run("search_expenses", { paidFrom: "2026-11-01" });
    expect(result.total).toBe(1);
    expect(result.totalAmount).toBe(300000);
    expect(result.items[0].paidAt).toBe("2026-11-03");
  });

  it("caps the list but still reports how many matched", () => {
    const many = Array.from({ length: MAX_RESULTS + 5 }, (_, i) => ({ id: `x${i}`, title: "x" }));
    const result = run("search_tasks", {}, { tasks: loaded(many) });
    expect(result.total).toBe(MAX_RESULTS + 5);
    expect(result.shown).toBe(MAX_RESULTS);
    expect(result.items).toHaveLength(MAX_RESULTS);
  });

  it("reports loading and load errors instead of an empty result", () => {
    const loading = run("search_tasks", {}, { tasks: { items: [], loading: true, error: null } });
    const failed = run("search_tasks", {}, { tasks: { items: [], loading: false, error: "permission-denied" } });
    expect(loading.isError).toBe(true);
    expect(failed.content).toContain("permission-denied");
  });

  it("rejects a date the model got wrong", () => {
    expect(run("search_expenses", { paidFrom: "last week" }).isError).toBe(true);
  });
});

describe("summarize_spending", () => {
  it("counts a payment in the month it was paid", () => {
    const result = run("summarize_spending", { fromMonth: "2026-10", toMonth: "2026-11" });
    expect(result.total).toBe(350000);
    expect(result.months).toEqual([
      { month: "2026-10", total: 50000 },
      { month: "2026-11", total: 300000 },
    ]);
    expect(result.categories[0]).toEqual({ category: "utilities", amount: 300000 });
  });

  it("splits a covered period across months in the spread view", () => {
    const result = run("summarize_spending", { fromMonth: "2026-11", view: "spread" });
    expect(result.total).toBe(100000);
  });

  it("rejects bad months", () => {
    expect(run("summarize_spending", { fromMonth: "2026-13" }).isError).toBe(true);
    expect(run("summarize_spending", { fromMonth: "2026-11", toMonth: "2026-10" }).isError).toBe(true);
  });
});
