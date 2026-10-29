import { describe, expect, it } from "vitest";
import { HOUSEHOLD_CURRENCY, formatMoney } from "../currency";

describe("formatMoney", () => {
  it("uses the household currency", () => {
    expect(HOUSEHOLD_CURRENCY).toBe("VND");
    expect(formatMoney(1500, "en-US")).toContain("1,500");
    expect(formatMoney(1500, "en-US")).toMatch(/₫|VND/);
  });

  it("rounds to whole units", () => {
    expect(formatMoney(1500.7, "en-US")).toContain("1,501");
  });

  it("accepts numeric strings", () => {
    expect(formatMoney("2000", "en-US")).toContain("2,000");
  });

  it("returns an empty string for missing or non-numeric amounts", () => {
    expect(formatMoney(null, "en-US")).toBe("");
    expect(formatMoney(undefined, "en-US")).toBe("");
    expect(formatMoney("", "en-US")).toBe("");
    expect(formatMoney("abc", "en-US")).toBe("");
    expect(formatMoney(Infinity, "en-US")).toBe("");
  });

  it("formats zero", () => {
    expect(formatMoney(0, "en-US")).toContain("0");
  });
});
