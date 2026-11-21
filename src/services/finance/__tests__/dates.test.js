import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatDate,
  formatRelativeDays,
  monthKey,
  parseDateOnly,
  toDateOnly,
  todayDateOnly,
} from "../dates";

describe("finance dates", () => {
  it("parseDateOnly reads YYYY-MM-DD in local time", () => {
    const date = parseDateOnly("2026-03-05");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 2, 5]);
  });

  it("parseDateOnly returns null for empty or invalid values", () => {
    expect(parseDateOnly("")).toBeNull();
    expect(parseDateOnly(null)).toBeNull();
    expect(parseDateOnly("not-a-date")).toBeNull();
  });

  it("toDateOnly pads and round-trips", () => {
    expect(toDateOnly(new Date(2026, 0, 9))).toBe("2026-01-09");
    expect(toDateOnly(parseDateOnly("2026-12-31"))).toBe("2026-12-31");
    expect(toDateOnly(null)).toBe("");
  });

  it("todayDateOnly matches the current local date", () => {
    expect(todayDateOnly()).toBe(toDateOnly(new Date()));
  });

  it("addMonths clamps to the last day of shorter months", () => {
    expect(toDateOnly(addMonths(new Date(2026, 0, 31), 1))).toBe("2026-02-28");
    expect(toDateOnly(addMonths(new Date(2028, 0, 31), 1))).toBe("2028-02-29");
  });

  it("addMonths crosses year boundaries both ways", () => {
    expect(toDateOnly(addMonths(new Date(2026, 10, 15), 3))).toBe("2027-02-15");
    expect(toDateOnly(addMonths(new Date(2026, 1, 15), -3))).toBe("2025-11-15");
  });

  it("addDays moves across month ends", () => {
    expect(toDateOnly(addDays(new Date(2026, 0, 31), 1))).toBe("2026-02-01");
    expect(toDateOnly(addDays(new Date(2026, 2, 1), -1))).toBe("2026-02-28");
  });

  it("monthKey formats YYYY-MM", () => {
    expect(monthKey(new Date(2026, 4, 20))).toBe("2026-05");
  });
});

describe("formatDate", () => {
  it("formats a date-only string in local time with a short month by default", () => {
    expect(formatDate("2026-03-05", "en-US")).toBe("Mar 5, 2026");
  });

  it("takes a month style", () => {
    expect(formatDate("2026-03-05", "en-US", { month: "long" })).toBe(
      "March 5, 2026",
    );
  });

  it("uses the fallback for an empty value", () => {
    expect(formatDate("", "en-US")).toBe("");
    expect(formatDate(null, "en-US", { fallback: "Not set" })).toBe("Not set");
  });

  it("returns a value that is not a date unchanged", () => {
    expect(formatDate("soon", "en-US")).toBe("soon");
  });
});

describe("formatRelativeDays", () => {
  it("words nearby days", () => {
    expect(formatRelativeDays(0, "en-US")).toBe("today");
    expect(formatRelativeDays(1, "en-US")).toBe("tomorrow");
    expect(formatRelativeDays(-1, "en-US")).toBe("yesterday");
  });

  it("counts days further out", () => {
    expect(formatRelativeDays(3, "en-US")).toBe("in 3 days");
    expect(formatRelativeDays(-3, "en-US")).toBe("3 days ago");
  });
});
