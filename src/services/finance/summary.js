import { addMonths, monthKey, parseDateOnly } from "./dates";

const AVERAGE_MONTH_DAYS = 365.25 / 12;

// Month keys from oldest to newest, ending with the month of `now`.
export function lastMonthKeys(count, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return Array.from({ length: count }, (_, index) =>
    monthKey(addMonths(start, index - count + 1)),
  );
}

// Cash view: the whole amount lands in the month it was paid.
function cashShares(expense) {
  const paidAt = expense.paidAt ? new Date(expense.paidAt) : null;
  if (!paidAt || Number.isNaN(paidAt.getTime())) return [];
  return [{ month: monthKey(paidAt), amount: expense.amount }];
}

// Spread view: an expense with a coverage period is split into equal monthly
// shares (a year of wifi → 12 × 1/12), starting from the first covered month.
function spreadShares(expense) {
  const start = parseDateOnly(expense.coverageStart);
  const end = parseDateOnly(expense.coverageEnd);
  if (!start || !end || end < start) return cashShares(expense);

  const days = Math.round((end - start) / 86400000) + 1;
  const months = Math.max(1, Math.round(days / AVERAGE_MONTH_DAYS));
  const firstMonth = new Date(start.getFullYear(), start.getMonth(), 1);
  return Array.from({ length: months }, (_, index) => ({
    month: monthKey(addMonths(firstMonth, index)),
    amount: expense.amount / months,
  }));
}

const sharesFor = (expense, mode) =>
  mode === "spread" ? spreadShares(expense) : cashShares(expense);

// Totals per month key for the given view ("cash" or "spread").
export function monthlyTotals(expenses, mode) {
  const totals = {};
  for (const expense of expenses) {
    for (const share of sharesFor(expense, mode)) {
      totals[share.month] = (totals[share.month] ?? 0) + share.amount;
    }
  }
  return totals;
}

// Totals per finance category for one month, largest first.
export function categoryTotals(expenses, month, mode) {
  const totals = {};
  for (const expense of expenses) {
    for (const share of sharesFor(expense, mode)) {
      if (share.month !== month) continue;
      const category = expense.category || "other";
      totals[category] = (totals[category] ?? 0) + share.amount;
    }
  }
  return Object.entries(totals)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}
