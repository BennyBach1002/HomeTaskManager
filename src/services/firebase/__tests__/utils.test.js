import { afterEach, describe, expect, it, vi } from "vitest";

// utils.js only needs Timestamp from firestore; a tiny fake keeps Firebase out of the test.
vi.mock("firebase/firestore", () => {
  class Timestamp {
    constructor(date) {
      this.date = date;
    }
    static fromDate(date) {
      return new Timestamp(date);
    }
    toDate() {
      return this.date;
    }
  }
  return { Timestamp };
});

const { createImageObjectId, logError, toISO, toTimestamp } = await import("../utils");
const { Timestamp } = await import("firebase/firestore");

describe("toTimestamp", () => {
  it("passes through null and undefined as null", () => {
    expect(toTimestamp(null)).toBeNull();
    expect(toTimestamp(undefined)).toBeNull();
  });

  it("keeps an existing Timestamp", () => {
    const ts = Timestamp.fromDate(new Date(0));
    expect(toTimestamp(ts)).toBe(ts);
  });

  it("converts Dates and date strings", () => {
    const date = new Date("2026-01-01T00:00:00Z");
    expect(toTimestamp(date).toDate()).toBe(date);
    expect(toTimestamp("2026-01-01T00:00:00Z").toDate().getTime()).toBe(date.getTime());
  });
});

describe("toISO", () => {
  it("converts timestamp-like values to ISO strings", () => {
    const ts = Timestamp.fromDate(new Date("2026-01-01T00:00:00Z"));
    expect(toISO(ts)).toBe("2026-01-01T00:00:00.000Z");
  });

  it("passes through strings and maps nullish to null", () => {
    expect(toISO("2026-01-01")).toBe("2026-01-01");
    expect(toISO(null)).toBeNull();
    expect(toISO(undefined)).toBeNull();
  });
});

describe("logError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs the function name, code and message", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("getThing", { code: "permission-denied", message: "no" });
    expect(spy).toHaveBeenCalledWith("[getThing]", "permission-denied", "no");
  });

  it("copes with plain values", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("getThing", "oops");
    expect(spy).toHaveBeenCalledWith("[getThing]", "unknown", "oops");
  });
});

describe("createImageObjectId", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns unique ids", () => {
    expect(createImageObjectId()).not.toBe(createImageObjectId());
  });

  it("uses crypto.randomUUID when present", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "uuid-1" });
    expect(createImageObjectId()).toBe("uuid-1");
  });

  it("falls back to getRandomValues as 32 hex chars", () => {
    vi.stubGlobal("crypto", { getRandomValues: (bytes) => bytes.fill(255) });
    expect(createImageObjectId()).toBe("ff".repeat(16));
  });

  it("falls back to time + random without crypto", () => {
    vi.stubGlobal("crypto", undefined);
    expect(createImageObjectId()).toMatch(/^\d+-[a-z0-9]+$/);
  });
});
