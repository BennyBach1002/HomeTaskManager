import { describe, expect, it } from "vitest";
import {
  getBillUpdatesAfterPayment,
  getBillingCycle,
  getPaymentDefaults,
  getUpcomingBills,
  isBillSettled,
  isRecurringBill,
} from "../bills";

describe("billing cycles", () => {
  it("looks up known cycles", () => {
    expect(getBillingCycle({ billingCycle: "quarterly" }).months).toBe(3);
  });

  it("treats missing or unknown cycles as one-time", () => {
    expect(getBillingCycle({}).value).toBe("one-time");
    expect(getBillingCycle({ billingCycle: "weekly" }).value).toBe("one-time");
    expect(getBillingCycle(undefined).value).toBe("one-time");
  });

  it("isRecurringBill is true only for repeating cycles", () => {
    expect(isRecurringBill({ billingCycle: "monthly" })).toBe(true);
    expect(isRecurringBill({ billingCycle: "one-time" })).toBe(false);
  });

  it("only one-time bills can be settled", () => {
    expect(isBillSettled({ isPaid: true })).toBe(true);
    expect(isBillSettled({ lastPaidAt: "2026-01-01" })).toBe(true);
    expect(isBillSettled({})).toBe(false);
    expect(isBillSettled({ billingCycle: "monthly", isPaid: true })).toBe(false);
  });
});

describe("getPaymentDefaults", () => {
  it("one-time bills have no coverage period", () => {
    const defaults = getPaymentDefaults({ amount: 100 });
    expect(defaults).toMatchObject({ amount: 100, coverageStart: "", coverageEnd: "" });
  });

  it("recurring bills cover one cycle from the billing period start", () => {
    const defaults = getPaymentDefaults({
      billingCycle: "monthly",
      amount: 50,
      billingPeriodStart: "2026-01-15",
    });
    expect(defaults.coverageStart).toBe("2026-01-15");
    expect(defaults.coverageEnd).toBe("2026-02-14");
  });

  it("falls back to an empty amount", () => {
    expect(getPaymentDefaults({}).amount).toBe("");
  });
});

describe("getBillUpdatesAfterPayment", () => {
  it("settles one-time bills", () => {
    expect(getBillUpdatesAfterPayment({}, { coverageEnd: "" })).toEqual({ dueDate: null, isPaid: true });
  });

  it("moves recurring bills to the next due date and period", () => {
    const updates = getBillUpdatesAfterPayment(
      { billingCycle: "monthly", dueDate: "2026-01-10" },
      { coverageEnd: "2026-01-31" },
    );
    expect(updates).toEqual({
      dueDate: "2026-02-10",
      billingPeriodStart: "2026-02-01",
      billingPeriodEnd: "2026-02-28",
    });
  });

  it("returns to the bill's usual day after a short month", () => {
    const bill = { billingCycle: "monthly", dueDay: 31 };
    const next = (dueDate) => getBillUpdatesAfterPayment({ ...bill, dueDate }, {}).dueDate;
    expect(next("2027-01-31")).toBe("2027-02-28");
    expect(next("2027-02-28")).toBe("2027-03-31");
  });

  it("keeps the stored period when no coverage end is given", () => {
    const updates = getBillUpdatesAfterPayment(
      {
        billingCycle: "yearly",
        dueDate: "2026-06-01",
        billingPeriodStart: "2026-01-01",
        billingPeriodEnd: "2026-12-31",
      },
      { coverageEnd: "" },
    );
    expect(updates).toEqual({
      dueDate: "2027-06-01",
      billingPeriodStart: "2026-01-01",
      billingPeriodEnd: "2026-12-31",
    });
  });

  it("returns a null due date when the bill had none", () => {
    expect(getBillUpdatesAfterPayment({ billingCycle: "monthly" }, { coverageEnd: "" }).dueDate).toBeNull();
  });
});

describe("getUpcomingBills", () => {
  const now = new Date(2026, 5, 15, 13, 30);
  const docs = [
    { id: "later", dueDate: "2026-07-10" },
    { id: "overdue", dueDate: "2026-06-10" },
    { id: "far", dueDate: "2026-12-01" },
    { id: "paid", dueDate: "2026-06-20", isPaid: true },
    { id: "nodue" },
    { id: "today", dueDate: "2026-06-15" },
  ];

  it("returns unpaid bills within the window, overdue first", () => {
    const result = getUpcomingBills(docs, 30, now);
    expect(result.map((r) => r.document.id)).toEqual(["overdue", "today", "later"]);
  });

  it("computes days left, negative when overdue", () => {
    const result = getUpcomingBills(docs, 30, now);
    expect(result.map((r) => r.daysLeft)).toEqual([-5, 0, 25]);
  });

  it("respects the window size", () => {
    expect(getUpcomingBills(docs, 7, now).map((r) => r.document.id)).toEqual(["overdue", "today"]);
  });

  it("keeps recurring bills even if flagged paid", () => {
    const recurring = [{ id: "r", billingCycle: "monthly", dueDate: "2026-06-20", isPaid: true }];
    expect(getUpcomingBills(recurring, 30, now)).toHaveLength(1);
  });
});

describe("paying several periods at once", () => {
  const bill = { billingCycle: "monthly", dueDate: "2026-12-05" };
  const dueAfter = (coverageStart, coverageEnd, document = bill) =>
    getBillUpdatesAfterPayment(document, { coverageStart, coverageEnd }).dueDate;

  it("moves the due date by every whole cycle paid", () => {
    expect(dueAfter("2026-12-01", "2027-11-30")).toBe("2027-12-05");
    expect(dueAfter("2026-12-01", "2027-05-31", { ...bill, billingCycle: "quarterly" })).toBe(
      "2027-06-05",
    );
  });

  it("moves it by one cycle for one period, a part period or none", () => {
    expect(dueAfter("2026-12-01", "2026-12-31")).toBe("2027-01-05");
    expect(dueAfter("2026-12-01", "2027-01-15")).toBe("2027-01-05");
    expect(dueAfter("2026-12-01", "2026-12-10")).toBe("2027-01-05");
    expect(dueAfter("", "")).toBe("2027-01-05");
  });
});
