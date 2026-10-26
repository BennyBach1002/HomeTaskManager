// One list of finance categories, shared by expenses, tasks and documents.
export const FINANCE_CATEGORIES = [
  { value: "housing", label: "Housing", icon: "home-2" },
  { value: "groceries", label: "Groceries", icon: "basket" },
  { value: "utilities", label: "Utilities", icon: "bolt" },
  { value: "transport", label: "Transport", icon: "route" },
  { value: "maintenance", label: "Maintenance", icon: "tool" },
  { value: "pets", label: "Pets", icon: "paw" },
  { value: "family", label: "Family", icon: "users" },
  { value: "other", label: "Other", icon: "receipt" },
];

const categoryByValue = Object.fromEntries(
  FINANCE_CATEGORIES.map((category) => [category.value, category]),
);

export const getFinanceCategory = (value) =>
  categoryByValue[value] ?? categoryByValue.other;

// Task categories are stored as their English label (see MyTasksPage).
const TASK_TO_FINANCE = {
  Groceries: "groceries",
  Kitchen: "groceries",
  "Maintenance & Repairs": "maintenance",
  "Garden & Outdoor": "maintenance",
  Pets: "pets",
  "Kids & Family": "family",
  "Bills & Admin": "utilities",
};

// Task categories that usually cost money, so completing one asks for the spend.
const SPENDING_TASK_CATEGORIES = new Set([
  "Groceries",
  "Maintenance & Repairs",
  "Garden & Outdoor",
  "Pets",
  "Kids & Family",
  "Bills & Admin",
  "Errands",
]);

export const taskFinanceCategory = (taskCategory) =>
  TASK_TO_FINANCE[taskCategory] ?? "other";

export const taskUsuallyCostsMoney = (task) =>
  task?.estimatedCost != null || SPENDING_TASK_CATEGORIES.has(task?.category);

const DOCUMENT_TO_FINANCE = {
  utility: "utilities",
  property: "housing",
  warranty: "maintenance",
  insurance: "other",
  other: "other",
};

export const documentFinanceCategory = (documentCategory) =>
  DOCUMENT_TO_FINANCE[documentCategory] ?? "other";
