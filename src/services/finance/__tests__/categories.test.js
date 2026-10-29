import { describe, expect, it } from "vitest";
import {
  FINANCE_CATEGORIES,
  documentFinanceCategory,
  getFinanceCategory,
  taskFinanceCategory,
  taskUsuallyCostsMoney,
} from "../categories";

describe("finance categories", () => {
  it("has unique values and ends with a catch-all", () => {
    const values = FINANCE_CATEGORIES.map((c) => c.value);
    expect(new Set(values).size).toBe(values.length);
    expect(values).toContain("other");
  });

  it("getFinanceCategory falls back to other", () => {
    expect(getFinanceCategory("pets").label).toBe("Pets");
    expect(getFinanceCategory("unknown").value).toBe("other");
    expect(getFinanceCategory(undefined).value).toBe("other");
  });

  it("maps task categories to finance categories", () => {
    expect(taskFinanceCategory("Kitchen")).toBe("groceries");
    expect(taskFinanceCategory("Bills & Admin")).toBe("utilities");
    expect(taskFinanceCategory("Something else")).toBe("other");
  });

  it("every mapped task category is a real finance category", () => {
    const values = FINANCE_CATEGORIES.map((c) => c.value);
    ["Groceries", "Kitchen", "Maintenance & Repairs", "Garden & Outdoor", "Pets", "Kids & Family", "Bills & Admin"]
      .forEach((cat) => expect(values).toContain(taskFinanceCategory(cat)));
  });

  it("taskUsuallyCostsMoney checks category or estimated cost", () => {
    expect(taskUsuallyCostsMoney({ category: "Errands" })).toBe(true);
    expect(taskUsuallyCostsMoney({ category: "Cleaning", estimatedCost: 0 })).toBe(true);
    expect(taskUsuallyCostsMoney({ category: "Cleaning" })).toBe(false);
    expect(taskUsuallyCostsMoney(undefined)).toBe(false);
  });

  it("maps document categories to finance categories", () => {
    expect(documentFinanceCategory("utility")).toBe("utilities");
    expect(documentFinanceCategory("property")).toBe("housing");
    expect(documentFinanceCategory("warranty")).toBe("maintenance");
    expect(documentFinanceCategory("bogus")).toBe("other");
  });
});
