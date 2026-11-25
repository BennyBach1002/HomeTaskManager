// Read-only chat tools. They search the full Redux data in the browser, so the
// assistant is not limited to the trimmed snapshot in chatContext.js.
import { isBillSettled, isRecurringBill } from "../finance/bills";
import { addMonths, monthKey, parseDateOnly, toDateOnly } from "../finance/dates";
import { categoryTotals, monthlyTotals } from "../finance/summary";

export const MAX_RESULTS = 30;
const MAX_TEXT = 300;
const MAX_MONTHS = 36;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const TASK_FIELDS = ["id", "title", "description", "status", "category", "assignedTo", "dueDate", "estimatedCost", "completedAt"];
const DOCUMENT_FIELDS = ["id", "title", "category", "provider", "referenceNumber", "description", "amount", "billingCycle", "dueDate", "renewalDate", "isPaid", "lastPaidAt", "responsibleMemberId"];
const EXPENSE_FIELDS = ["amount", "category", "paidAt", "paidBy", "note", "coverageStart", "coverageEnd"];

// A problem the assistant should be told about, as opposed to a bug.
class QueryError extends Error {}

// Lower case without accents, so "tien dien" finds "Tiền điện".
const fold = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d");

// Every word of the query must appear somewhere in the given values.
function matchesText(query, values) {
  const haystack = fold(values.filter(Boolean).join(" "));
  return fold(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

// The local calendar day of a date-only or ISO value, or "" when there is none.
const dayOf = (value) => toDateOnly(parseDateOnly(value));

function dateRange(from, to) {
  for (const value of [from, to]) {
    if (value && !(DATE_ONLY.test(value) && parseDateOnly(value))) {
      throw new QueryError(`"${value}" is not a YYYY-MM-DD date.`);
    }
  }
  return (value) => {
    if (!from && !to) return true;
    const day = dayOf(value);
    return Boolean(day) && (!from || day >= from) && (!to || day <= to);
  };
}

// Never report "nothing found" for data that has not arrived.
function itemsOf(state, name) {
  const slice = state[name];
  if (slice.error) throw new QueryError(`The ${name} could not be loaded: ${slice.error}`);
  if (slice.loading) throw new QueryError(`The ${name} are still loading. Try again shortly.`);
  return slice.items;
}

function pick(item, fields) {
  const entries = fields
    .filter((key) => item[key] != null && item[key] !== "")
    .map((key) => {
      const value = item[key];
      return [key, typeof value === "string" ? value.slice(0, MAX_TEXT) : value];
    });
  return Object.fromEntries(entries);
}

const page = (matches, fields) => ({
  total: matches.length,
  shown: Math.min(matches.length, MAX_RESULTS),
  items: matches.slice(0, MAX_RESULTS).map((item) => pick(item, fields)),
});

// Earliest due date first, items without one last.
const byDueDate = (a, b) =>
  (dayOf(a.dueDate) || "9999").localeCompare(dayOf(b.dueDate) || "9999");

function searchTasks(state, { text, status, assigneeId, category, dueFrom, dueTo }) {
  const due = dateRange(dueFrom, dueTo);
  const matches = itemsOf(state, "tasks").filter(
    (task) =>
      (!text || matchesText(text, [task.title, task.description, task.category])) &&
      (!status || (status === "completed") === (task.status === "completed")) &&
      (!assigneeId ||
        (assigneeId === "none" ? !task.assignedTo : task.assignedTo === assigneeId)) &&
      (!category || fold(task.category) === fold(category)) &&
      due(task.dueDate),
  );
  return page([...matches].sort(byDueDate), TASK_FIELDS);
}

// The same bills the app offers "Mark as paid" for.
const needsPayment = (document) =>
  !isBillSettled(document) && (isRecurringBill(document) || document.amount != null);

function searchDocuments(state, { text, category, unpaidOnly, dueFrom, dueTo }) {
  const due = dateRange(dueFrom, dueTo);
  const matches = itemsOf(state, "documents").filter(
    (document) =>
      (!text ||
        matchesText(text, [document.title, document.provider, document.referenceNumber, document.description])) &&
      (!category || document.category === category) &&
      (!unpaidOnly || needsPayment(document)) &&
      due(document.dueDate),
  );
  return page([...matches].sort(byDueDate), DOCUMENT_FIELDS);
}

function searchExpenses(state, { text, category, paidBy, paidFrom, paidTo }) {
  const paid = dateRange(paidFrom, paidTo);
  const matches = itemsOf(state, "expenses").filter(
    (expense) =>
      (!text || matchesText(text, [expense.note, expense.category])) &&
      (!category || expense.category === category) &&
      (!paidBy || expense.paidBy === paidBy) &&
      paid(expense.paidAt),
  );
  const result = page(matches, EXPENSE_FIELDS);
  result.items.forEach((item) => {
    if (item.paidAt) item.paidAt = dayOf(item.paidAt);
  });
  // The total covers every match, including the ones not shown.
  return { ...result, totalAmount: matches.reduce((sum, item) => sum + (item.amount ?? 0), 0) };
}

function monthsBetween(from, to) {
  for (const value of [from, to]) {
    if (!MONTH.test(value ?? "")) throw new QueryError("fromMonth and toMonth must be YYYY-MM.");
  }
  if (from > to) throw new QueryError("fromMonth must not be after toMonth.");
  const months = [];
  for (let date = parseDateOnly(`${from}-01`); monthKey(date) <= to; date = addMonths(date, 1)) {
    months.push(monthKey(date));
    if (months.length > MAX_MONTHS) throw new QueryError(`Ask for at most ${MAX_MONTHS} months.`);
  }
  return months;
}

function summarizeSpending(state, { fromMonth, toMonth, view = "cash" }) {
  if (view !== "cash" && view !== "spread") throw new QueryError('view must be "cash" or "spread".');
  const months = monthsBetween(fromMonth, toMonth ?? fromMonth);
  const expenses = itemsOf(state, "expenses");
  const totals = monthlyTotals(expenses, view);
  const categories = {};
  for (const month of months) {
    for (const { category, amount } of categoryTotals(expenses, month, view)) {
      categories[category] = (categories[category] ?? 0) + amount;
    }
  }
  return {
    view,
    currency: "VND",
    total: Math.round(months.reduce((sum, month) => sum + (totals[month] ?? 0), 0)),
    months: months.map((month) => ({ month, total: Math.round(totals[month] ?? 0) })),
    categories: Object.entries(categories)
      .map(([category, amount]) => ({ category, amount: Math.round(amount) }))
      .sort((a, b) => b.amount - a.amount),
  };
}

const READ_TOOLS = {
  search_tasks: searchTasks,
  search_documents: searchDocuments,
  search_expenses: searchExpenses,
  summarize_spending: summarizeSpending,
};

export const isReadTool = (name) => Object.hasOwn(READ_TOOLS, name);

// Returns the same { content, isError } shape as the actions in chatSlice.
export function runReadTool(name, input, state) {
  try {
    return { content: JSON.stringify(READ_TOOLS[name](state, input ?? {})), isError: false };
  } catch (err) {
    if (!(err instanceof QueryError)) console.error(`[${name}]`, err);
    return { content: err.message || "Search failed.", isError: true };
  }
}
