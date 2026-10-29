import { describe, expect, it } from "vitest";
import { categoryTotals, lastMonthKeys, monthlyTotals } from "../summary";

describe("lastMonthKeys", () => {
  it("lists months oldest to newest ending at the current month", () => {
    expect(lastMonthKeys(3, new Date(2026, 1, 20))).toEqual(["2025-12", "2026-01", "2026-02"]);
  });

  it("returns a single month for count 1", () => {
    expect(lastMonthKeys(1, new Date(2026, 6, 31))).toEqual(["2026-07"]);
  });
});

describe("monthlyTotals", () => {
  const expenses = [
    { amount: 100, paidAt: new Date(2026, 0, 10).toISOString(), category: "utilities" },
    { amount: 50, paidAt: new Date(2026, 0, 25).toISOString(), category: "pets" },
    {
      amount: 1200,
      paidAt: new Date(2026, 0, 5).toISOString(),
      coverageStart: "2026-01-01",
      coverageEnd: "2026-12-31",
      category: "utilities",
    },
  ];

  it("cash view puts the whole amount in the paid month", () => {
    expect(monthlyTotals(expenses, "cash")).toEqual({ "2026-01": 1350 });
  });

  it("spread view splits covered expenses into equal monthly shares", () => {
    const totals = monthlyTotals(expenses, "spread");
    expect(Object.keys(totals)).toHaveLength(12);
    expect(totals["2026-01"]).toBeCloseTo(100 + 50 + 100);
    expect(totals["2026-12"]).toBeCloseTo(100);
  });

  it("spread view uses cash for expenses without a valid coverage period", () => {
    const bad = [
      { amount: 10, paidAt: new Date(2026, 2, 1).toISOString(), coverageStart: "2026-05-01", coverageEnd: "2026-04-01" },
    ];
    expect(monthlyTotals(bad, "spread")).toEqual({ "2026-03": 10 });
  });

  it("ignores expenses with a missing or invalid paidAt in cash view", () => {
    expect(monthlyTotals([{ amount: 5 }, { amount: 5, paidAt: "garbage" }], "cash")).toEqual({});
  });

  it("returns an empty object for no expenses", () => {
    expect(monthlyTotals([], "cash")).toEqual({});
  });
});

describe("categoryTotals", () => {
  const expenses = [
    { amount: 100, paidAt: new Date(2026, 0, 10).toISOString(), category: "utilities" },
    { amount: 300, paidAt: new Date(2026, 0, 12).toISOString(), category: "pets" },
    { amount: 25, paidAt: new Date(2026, 0, 14).toISOString() },
    { amount: 999, paidAt: new Date(2026, 1, 1).toISOString(), category: "pets" },
  ];

  it("sums per category for one month, largest first", () => {
    expect(categoryTotals(expenses, "2026-01", "cash")).toEqual([
      { category: "pets", amount: 300 },
      { category: "utilities", amount: 100 },
      { category: "other", amount: 25 },
    ]);
  });

  it("returns an empty list for a month with no spending", () => {
    expect(categoryTotals(expenses, "2025-01", "cash")).toEqual([]);
  });
});
