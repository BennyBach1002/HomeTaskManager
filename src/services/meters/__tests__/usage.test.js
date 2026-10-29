import { describe, expect, it } from "vitest";
import { buildDaily, buildMonthly, summarize, toDateKey, toMonthKey } from "../usage";
import { METER_STALE_HOURS, METER_TYPES } from "../meterTypes";

const now = new Date(2026, 5, 15, 12, 0, 0);

describe("meter types", () => {
  it("defines electricity and water", () => {
    expect(Object.keys(METER_TYPES)).toEqual(["electricity", "water"]);
    expect(METER_TYPES.electricity.unit).toBe("kWh");
    expect(METER_STALE_HOURS).toBeGreaterThan(0);
  });
});

describe("date keys", () => {
  it("formats day and month keys", () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toMonthKey(new Date(2026, 0, 5))).toBe("2026-01");
  });
});

describe("buildMonthly", () => {
  const readings = [
    { date: "2026-06-01", value: 10 },
    { date: "2026-06-02", value: 5 },
    { date: "2026-04-30", value: 7 },
  ];

  it("returns `count` months oldest first, ending at the current month", () => {
    const months = buildMonthly(readings, now, 3);
    expect(months.map((m) => m.key)).toEqual(["2026-04", "2026-05", "2026-06"]);
  });

  it("sums per month and flags months with data", () => {
    const months = buildMonthly(readings, now, 3);
    expect(months.map((m) => m.total)).toEqual([7, 0, 15]);
    expect(months.map((m) => m.hasData)).toEqual([true, false, true]);
  });

  it("defaults to 12 months", () => {
    expect(buildMonthly([], now)).toHaveLength(12);
  });
});

describe("buildDaily", () => {
  it("keeps gaps as null values", () => {
    const days = buildDaily(
      [{ date: "2026-06-15", value: 3 }, { date: "2026-06-13", value: 1 }],
      now,
      3,
    );
    expect(days.map((d) => d.key)).toEqual(["2026-06-13", "2026-06-14", "2026-06-15"]);
    expect(days.map((d) => d.value)).toEqual([1, null, 3]);
  });

  it("defaults to 14 days", () => {
    expect(buildDaily([], now)).toHaveLength(14);
  });
});

describe("summarize", () => {
  it("handles no readings", () => {
    const s = summarize([], now);
    expect(s).toMatchObject({
      monthTotal: 0,
      dailyAvg: 0,
      deltaPercent: null,
      peak: null,
      daysTracked: 0,
      lastSeen: null,
      hoursSince: null,
      online: false,
    });
  });

  it("totals and averages the current month and finds the peak", () => {
    const s = summarize(
      [
        { date: "2026-06-01", value: 10 },
        { date: "2026-06-02", value: 30 },
        { date: "2026-05-10", value: 10 },
      ],
      now,
    );
    expect(s.monthTotal).toBe(40);
    expect(s.dailyAvg).toBe(20);
    expect(s.prevAvg).toBe(10);
    expect(s.peak).toEqual({ date: "2026-06-02", value: 30 });
    expect(s.daysTracked).toBe(2);
  });

  it("compares daily averages as a percentage", () => {
    const s = summarize(
      [
        { date: "2026-06-01", value: 15 },
        { date: "2026-05-01", value: 10 },
      ],
      now,
    );
    expect(s.deltaPercent).toBe(50);
  });

  it("has no delta without a previous month", () => {
    expect(summarize([{ date: "2026-06-01", value: 5 }], now).deltaPercent).toBeNull();
  });

  it("is online when the latest reading is recent", () => {
    const recordedAt = new Date(2026, 5, 15, 6, 0, 0).toISOString();
    const s = summarize([{ date: "2026-06-15", value: 1, recordedAt }], now);
    expect(s.online).toBe(true);
    expect(s.hoursSince).toBe(6);
  });

  it("is offline when the latest reading is older than the stale window", () => {
    const old = new Date(now.getTime() - (METER_STALE_HOURS + 1) * 3600 * 1000).toISOString();
    const s = summarize([{ date: "2026-06-13", value: 1, recordedAt: old }], now);
    expect(s.online).toBe(false);
    expect(s.hoursSince).toBe(METER_STALE_HOURS + 1);
  });

  it("falls back to the end of the reading date without recordedAt", () => {
    const s = summarize([{ date: "2026-06-15", value: 1 }], now);
    expect(s.lastSeen.getFullYear()).toBe(2026);
    expect(s.online).toBe(true);
  });
});
