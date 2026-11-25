// Builds the household snapshot sent with every chat request, so the assistant
// can answer questions about tasks, spending, meters, documents and switches.
// Kept small on purpose: each list is capped and only some fields are sent. Expenses
// and meter readings keep the newest; tasks and documents are not sorted, so the ones
// kept can be any. The search tools in queryTools.js reach the rest.

import { withLocalDays } from "./localDays";

const MAX_OPEN_TASKS = 50;
const MAX_DONE_TASKS = 10;
const MAX_EXPENSES = 40;
const MAX_DOCUMENTS = 40;
const MAX_METER_READINGS = 12;

const MEMBER_FIELDS = ["id", "displayName", "role"];
const TASK_FIELDS = [
  "id",
  "title",
  "status",
  "category",
  "assignedTo",
  "dueDate",
  "estimatedCost",
  "completedAt",
];
const EXPENSE_FIELDS = ["amount", "category", "paidAt", "paidBy", "note"];
const DOCUMENT_FIELDS = ["id", "title", "category", "amount", "dueDate", "status"];
const METER_OMIT = ["id", "householdId", "createdBy", "createdAt", "updatedAt"];
const SWITCH_FIELDS = ["id", "name", "label", "room", "channel", "channels", "online", "on"];

function pick(item, fields) {
  return withLocalDays(
    Object.fromEntries(
      fields.filter((key) => item[key] != null).map((key) => [key, item[key]]),
    ),
  );
}

function omit(item, fields) {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => !fields.includes(key)),
  );
}

export function buildChatContext(state) {
  const { user } = state.auth;
  const tasks = state.tasks.items;
  const open = tasks.filter((task) => task.status !== "completed");
  const done = tasks.filter((task) => task.status === "completed");

  return {
    currentUser: user && { id: user.uid, name: user.displayName },
    members: Object.values(state.members.byId).map((m) =>
      pick(m, MEMBER_FIELDS),
    ),
    tasks: [
      ...open.slice(0, MAX_OPEN_TASKS),
      ...done.slice(0, MAX_DONE_TASKS),
    ].map((task) => pick(task, TASK_FIELDS)),
    recentExpenses: state.expenses.items
      .slice(0, MAX_EXPENSES)
      .map((expense) => pick(expense, EXPENSE_FIELDS)),
    documents: state.documents.items
      .slice(0, MAX_DOCUMENTS)
      .map((document) => pick(document, DOCUMENT_FIELDS)),
    meterReadings: state.meters.items
      .slice(-MAX_METER_READINGS)
      .map((reading) => omit(reading, METER_OMIT)),
    switches: state.aqara.switches.map((item) => pick(item, SWITCH_FIELDS)),
  };
}
