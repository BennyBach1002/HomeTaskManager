import { describe, expect, it } from "vitest";
import { formatAge, parseStatus, validateStatus } from "../status";

describe("parseStatus", () => {
  it("turns the stored timestamp into milliseconds", () => {
    const updatedAt = { toMillis: () => 1234 };

    expect(parseStatus({ key: "home", note: " hi ", updatedAt })).toEqual({
      key: "home",
      note: "hi",
      updatedAt: 1234,
    });
  });

  it("keeps an unconfirmed write with no timestamp", () => {
    expect(parseStatus({ key: "busy", updatedAt: null })).toEqual({
      key: "busy",
      note: "",
      updatedAt: null,
    });
  });

  it.each([undefined, null, {}, { key: "gone" }, { key: "toString" }])(
    "treats %j as no status",
    (raw) => {
      expect(parseStatus(raw)).toBeNull();
    },
  );
});

describe("validateStatus", () => {
  it("trims the note", () => {
    expect(validateStatus({ key: "away", note: "  work " })).toEqual({
      key: "away",
      note: "work",
    });
  });

  it("refuses an unknown key and a long note", () => {
    expect(() => validateStatus({ key: "party" })).toThrow("Choose a status.");
    expect(() =>
      validateStatus({ key: "home", note: "x".repeat(61) }),
    ).toThrow("60");
  });
});

describe("formatAge", () => {
  const now = 10 * 24 * 60 * 60 * 1000;

  it.each([
    [0, "this minute"],
    [-5000, "this minute"],
    [3 * 60 * 1000, "3 minutes ago"],
    [2 * 60 * 60 * 1000, "2 hours ago"],
    [3 * 24 * 60 * 60 * 1000, "3 days ago"],
  ])("describes %i ms ago", (age, text) => {
    expect(formatAge(now - age, now, "en-US")).toBe(text);
  });
});
