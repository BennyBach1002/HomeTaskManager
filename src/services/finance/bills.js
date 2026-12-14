import {
  addDays,
  addMonths,
  parseDateOnly,
  toDateOnly,
  todayDateOnly,
} from "./dates";

export const BILLING_CYCLES = [
  { value: "monthly", label: "Monthly", months: 1 },
  { value: "quarterly", label: "Every 3 months", months: 3 },
  { value: "yearly", label: "Yearly", months: 12 },
  { value: "one-time", label: "One-time", months: 0 },
];

const cycleByValue = Object.fromEntries(
  BILLING_CYCLES.map((cycle) => [cycle.value, cycle]),
);

// Documents saved before billing cycles existed count as one-time.
export const getBillingCycle = (document) =>
  cycleByValue[document?.billingCycle] ?? cycleByValue["one-time"];

export const isRecurringBill = (document) => getBillingCycle(document).months > 0;

export const isBillSettled = (document) =>
  !isRecurringBill(document) && Boolean(document?.isPaid || document?.lastPaidAt);

// Prefill for the "Mark as paid" dialog: the usual amount and the next period
// this payment covers (starting at the stored billing period, or today).
export function getPaymentDefaults(document) {
  const { months } = getBillingCycle(document);
  const today = todayDateOnly();
  if (!months) {
    return {
      amount: document?.amount ?? "",
      paidAt: today,
      coverageStart: "",
      coverageEnd: "",
    };
  }
  const start = parseDateOnly(document?.billingPeriodStart) ?? parseDateOnly(today);
  return {
    amount: document?.amount ?? "",
    paidAt: today,
    coverageStart: toDateOnly(start),
    coverageEnd: toDateOnly(addDays(addMonths(start, months), -1)),
  };
}

// How many whole cycles the paid period spans. A part period counts as one.
function cyclesCovered(months, coverageStart, coverageEnd) {
  const start = parseDateOnly(coverageStart);
  const end = parseDateOnly(coverageEnd);
  let cycles = 1;
  if (!start || !end) return cycles;
  while (addDays(addMonths(start, (cycles + 1) * months), -1) <= end) cycles += 1;
  return cycles;
}

// Fields to write on the document once a payment is recorded: recurring bills
// move their due date past every cycle paid and start the next billing period, one-time
// bills are settled.
export function getBillUpdatesAfterPayment(document, { coverageStart, coverageEnd }) {
  const { months } = getBillingCycle(document);
  if (!months) return { dueDate: null, isPaid: true };

  const due = parseDateOnly(document.dueDate);
  const paidUntil = parseDateOnly(coverageEnd);
  const nextStart = paidUntil ? addDays(paidUntil, 1) : null;
  const paidMonths = months * cyclesCovered(months, coverageStart, coverageEnd);
  return {
    // dueDay is the bill's usual day, so a short month does not move it for good.
    dueDate: due
      ? toDateOnly(addMonths(due, paidMonths, document.dueDay || due.getDate()))
      : null,
    billingPeriodStart: nextStart
      ? toDateOnly(nextStart)
      : (document.billingPeriodStart ?? null),
    billingPeriodEnd: nextStart
      ? toDateOnly(addDays(addMonths(nextStart, months), -1))
      : (document.billingPeriodEnd ?? null),
  };
}

// A payment can be taken back when it is the bill's latest one and recorded what the
// bill looked like before it.
export const canUndoPayment = (expense, document) =>
  Boolean(expense?.billBefore) && document?.lastPaymentId === expense.id;

// Unpaid bills due within `withinDays`, overdue ones first.
export function getUpcomingBills(documents, withinDays = 30, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const limit = addDays(today, withinDays);
  return documents
    .map((document) => ({ document, due: parseDateOnly(document.dueDate) }))
    .filter(
      ({ document, due }) => due && due <= limit && !isBillSettled(document),
    )
    .sort((a, b) => a.due - b.due)
    .map(({ document, due }) => ({
      document,
      daysLeft: Math.round((due - today) / 86400000),
    }));
}
