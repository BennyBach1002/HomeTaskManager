import { toLocalDay } from "../finance/dates";

const DATE_FIELDS = ["dueDate", "completedAt", "paidAt", "lastPaidAt"];

// The assistant is not told the time zone, so it gets calendar days, never UTC times.
export function withLocalDays(record) {
  const result = { ...record };
  for (const field of DATE_FIELDS) {
    if (result[field]) result[field] = toLocalDay(result[field]) || result[field];
  }
  return result;
}
