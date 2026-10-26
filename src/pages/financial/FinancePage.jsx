import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getLocale, useTranslation } from "../../i18n";
import AppLayout from "../../components/AppLayout";
import SkeletonScreen from "../../components/SkeletonScreen";
import TablerIcon from "../../components/TablerIcon";
import FormDialog from "../../components/form/FormDialog";
import { ExpenseForm } from "../../components/form/ExpenseForm";
import {
  createExpense,
  deleteExpense,
  markDocumentPaid,
  updateExpense,
} from "../../services/firebase";
import { patchDocument } from "../../store/documentsSlice";
import { formatMoney } from "../../services/finance/currency";
import { getFinanceCategory } from "../../services/finance/categories";
import { parseDateOnly, toDateOnly } from "../../services/finance/dates";
import {
  getPaymentDefaults,
  getUpcomingBills,
  isRecurringBill,
} from "../../services/finance/bills";
import {
  categoryTotals,
  lastMonthKeys,
  monthlyTotals,
} from "../../services/finance/summary";

const NO_MEMBERS = {};
const RECENT_LIMIT = 10;

const monthLabel = (key, locale, options) => {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(locale, options);
};

const formatDay = (value, locale) =>
  parseDateOnly(value)?.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  }) ?? "";

// Expense values as the form expects them (date-only strings).
const toFormValues = (expense) => ({
  amount: expense.amount,
  category: expense.category,
  paidAt: expense.paidAt ? toDateOnly(new Date(expense.paidAt)) : "",
  coverageStart: expense.coverageStart ?? "",
  coverageEnd: expense.coverageEnd ?? "",
  note: expense.note ?? "",
});

function FinancePage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const dispatch = useDispatch();
  // "cash" = counted when paid, "spread" = prepaid bills split over their months.
  const [view, setView] = useState("cash");
  // null | { type: "add" } | { type: "edit" | "delete", expense } | { type: "pay", document }
  const [dialog, setDialog] = useState(null);
  const [actionError, setActionError] = useState("");

  const expenses = useSelector((state) => state.expenses.items);
  const loading = useSelector((state) => state.expenses.loading);
  const expensesError = useSelector((state) => state.expenses.error);
  const documents = useSelector((state) => state.documents.items);
  const documentsError = useSelector((state) => state.documents.error);
  const tasks = useSelector((state) => state.tasks.items);
  const membersById = useSelector((state) => state.members?.byId ?? NO_MEMBERS);
  const user = useSelector((state) => state.auth.user);
  const isAdmin = user?.role === "admin";

  const months = useMemo(() => lastMonthKeys(12), []);
  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];

  const cashTotals = useMemo(() => monthlyTotals(expenses, "cash"), [expenses]);
  const spreadTotals = useMemo(
    () => monthlyTotals(expenses, "spread"),
    [expenses],
  );
  const viewTotals = view === "cash" ? cashTotals : spreadTotals;

  const paidThisMonth = cashTotals[thisMonth] ?? 0;
  const monthlyCost = spreadTotals[thisMonth] ?? 0;
  const current = viewTotals[thisMonth] ?? 0;
  const previous = viewTotals[lastMonth] ?? 0;
  const changePercent = previous
    ? Math.round((Math.abs(current - previous) / previous) * 100)
    : null;

  const bars = months.map((month) => ({
    month,
    amount: viewTotals[month] ?? 0,
  }));
  const maxBar = Math.max(...bars.map((bar) => bar.amount), 1);

  const categories = useMemo(
    () => categoryTotals(expenses, thisMonth, view),
    [expenses, thisMonth, view],
  );
  const categoryTotal = categories.reduce((sum, item) => sum + item.amount, 0);

  const upcomingBills = useMemo(() => getUpcomingBills(documents), [documents]);
  const recentExpenses = expenses.slice(0, RECENT_LIMIT);

  const sourceOf = (expense) => {
    const { type, id } = expense.source ?? {};
    if (type === "task") {
      const task = tasks.find((item) => item.id === id);
      return { path: `/tasks/${id}`, title: task?.title, icon: "list-details" };
    }
    if (type === "document") {
      const document = documents.find((item) => item.id === id);
      return { path: `/document/${id}`, title: document?.title, icon: "file" };
    }
    return null;
  };

  const canChange = (expense) => isAdmin || expense.createdBy === user?.uid;

  const closeDialog = () => setDialog(null);

  async function handleAdd(values) {
    await createExpense({
      ...values,
      householdId: user.householdId,
      createdBy: user.uid,
      source: { type: "manual", id: null },
    });
    closeDialog();
  }

  // The target is passed in rather than read from `dialog`: the React Compiler
  // reads a closure's property paths during render, and `dialog` is null then.
  async function handleEdit(expense, values) {
    await updateExpense(expense.id, values);
    closeDialog();
  }

  async function handleDelete(expense) {
    setActionError("");
    try {
      await deleteExpense(expense.id);
      closeDialog();
    } catch {
      setActionError(t("Could not delete this payment. Please try again."));
      closeDialog();
    }
  }

  async function handlePay(document, payment) {
    const { documentUpdates } = await markDocumentPaid(document, payment, {
      createdBy: user.uid,
    });
    dispatch(patchDocument({ id: document.id, changes: documentUpdates }));
    closeDialog();
  }

  const dueText = (daysLeft) => {
    const relative = new Intl.RelativeTimeFormat(locale, {
      numeric: "auto",
    }).format(daysLeft, "day");
    return daysLeft < 0
      ? t("Overdue, {{date}}", { date: relative })
      : t("Due {{date}}", { date: relative });
  };

  // Shown in both the normal and the empty view.
  const upcomingBillsSection = (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="card-title text-base">{t("Upcoming bills")}</h2>
          <span className="text-xs text-base-content/50">
            {t("Next 30 days")}
          </span>
        </div>
        {documentsError ? (
          <p
            className="alert alert-soft alert-error break-words text-sm"
            role="alert"
          >
            {t("Could not load bills: {{error}}", { error: documentsError })}
          </p>
        ) : upcomingBills.length ? (
          <div className="flex flex-col gap-2">
            {upcomingBills.map(({ document, daysLeft }) => (
              <div
                key={document.id}
                className="flex items-center gap-3 rounded-xl bg-base-200/60 p-3"
              >
                <Link
                  to={`/document/${document.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="truncate font-medium text-base-content">
                    {document.title}
                  </div>
                  <div
                    className={`text-xs ${daysLeft < 0 ? "text-error" : "text-base-content/60"}`}
                  >
                    {dueText(daysLeft)}
                    {document.amount != null &&
                      ` · ${formatMoney(document.amount, locale)}`}
                  </div>
                </Link>
                <button
                  type="button"
                  className="btn btn-primary btn-soft btn-sm shrink-0"
                  onClick={() => setDialog({ type: "pay", document })}
                >
                  {t("Mark as paid")}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-2 text-center text-sm text-base-content/60">
            {t("No bills due in the next 30 days")}
          </p>
        )}
      </div>
    </section>
  );

  const header = (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-ghost btn-sm"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-base-content">
            {t("Finance")}
          </h1>
          <p className="truncate text-sm text-base-content/60">
            {t("Household spending")}
          </p>
        </div>
      </div>
      <button
        className="btn btn-primary btn-circle btn-sm"
        type="button"
        aria-label={t("Add expense")}
        onClick={() => setDialog({ type: "add" })}
      >
        <TablerIcon icon="plus" className="size-5" />
      </button>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="finance-screen">
      {actionError && (
        <p
          className="alert alert-soft alert-error mt-3 break-words"
          role="alert"
        >
          {actionError}
        </p>
      )}
      {loading ? (
        <SkeletonScreen />
      ) : expensesError ? (
        <section className="card mt-3 border border-error/20 bg-base-100 shadow-sm">
          <div className="card-body items-center gap-3 p-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-error/10 text-error">
              <TablerIcon icon="alert-circle" className="size-7" />
            </span>
            <h2 className="text-base font-semibold text-base-content">
              {t("Could not load your spending")}
            </h2>
            <p
              className="max-w-sm break-words text-sm text-base-content/70 [overflow-wrap:anywhere]"
              role="alert"
            >
              {expensesError}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.location.reload()}
            >
              {t("Refresh")}
            </button>
          </div>
        </section>
      ) : !expenses.length ? (
        <div className="flex flex-col gap-4 py-3">
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body items-center gap-3 p-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <TablerIcon icon="wallet" className="size-7" />
              </span>
              <h2 className="text-base font-semibold text-base-content">
                {t("No spending recorded yet")}
              </h2>
              <p className="max-w-sm text-sm text-base-content/70">
                {t(
                  "Spending shows up here when you finish a task that cost money, mark a bill as paid, or add an expense.",
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setDialog({ type: "add" })}
                >
                  <TablerIcon icon="plus" className="size-4" />
                  {t("Add expense")}
                </button>
                <Link to="/tasks" className="btn btn-outline btn-sm">
                  {t("Tasks")}
                </Link>
                <Link to="/documents" className="btn btn-outline btn-sm">
                  {t("Documents")}
                </Link>
              </div>
            </div>
          </section>
          {(upcomingBills.length > 0 || documentsError) && upcomingBillsSection}
        </div>
      ) : (
        <div className="flex flex-col gap-4 py-3">
          <section className="card overflow-hidden bg-primary text-primary-content shadow-sm">
            <div className="card-body gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm opacity-80">{t("Paid this month")}</p>
                  <p className="mt-1 break-words text-3xl font-bold">
                    {formatMoney(paidThisMonth, locale)}
                  </p>
                </div>
                <span className="badge shrink-0 border-white/20 bg-white/10 text-primary-content">
                  {monthLabel(thisMonth, locale, { month: "long" })}
                </span>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-xs opacity-80">{t("Monthly cost")}</p>
                <p className="text-lg font-semibold">
                  {formatMoney(monthlyCost, locale)}
                </p>
                <p className="text-xs opacity-75">
                  {t(
                    "Bills paid in advance are spread across the months they cover.",
                  )}
                </p>
              </div>
              {changePercent != null && (
                <div className="flex items-center gap-2 text-sm">
                  <TablerIcon
                    icon={current <= previous ? "trending-down" : "trending-up"}
                    className="size-4"
                  />
                  <span>
                    {t(
                      current <= previous
                        ? "{{percent}}% less than last month"
                        : "{{percent}}% more than last month",
                      { percent: changePercent },
                    )}
                  </span>
                </div>
              )}
            </div>
          </section>

          {upcomingBillsSection}

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="card-title text-base">
                  {t("Monthly spending")}
                </h2>
                <div
                  className="join"
                  role="group"
                  aria-label={t("Spending view")}
                >
                  {[
                    ["cash", "Paid"],
                    ["spread", "Monthly cost"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`btn join-item btn-xs ${view === value ? "btn-primary" : "btn-outline"}`}
                      aria-pressed={view === value}
                      onClick={() => setView(value)}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex h-36 items-end justify-between gap-2 border-b border-base-content/10 px-1">
                {bars.map((bar, index) => (
                  <div
                    key={bar.month}
                    className="flex h-full min-w-0 flex-1 items-end"
                    title={`${monthLabel(bar.month, locale, { month: "short", year: "numeric" })}: ${formatMoney(bar.amount, locale)}`}
                    aria-label={`${monthLabel(bar.month, locale, { month: "long", year: "numeric" })}: ${formatMoney(bar.amount, locale)}`}
                  >
                    <div
                      className={`w-full rounded-t-md ${index === bars.length - 1 ? "bg-primary" : "bg-primary/25"}`}
                      style={{
                        height: `${bar.amount ? Math.max((bar.amount / maxBar) * 100, 3) : 0}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between gap-2 px-1 text-[0.6rem] text-base-content/50">
                {bars.map((bar) => (
                  <span key={bar.month} className="min-w-0 flex-1 text-center">
                    {monthLabel(bar.month, locale, { month: "narrow" })}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-4 p-4">
              <h2 className="card-title text-base">
                {t("Spending by category")}
              </h2>
              {categories.length ? (
                <div className="flex flex-col gap-4">
                  {categories.map((item) => {
                    const category = getFinanceCategory(item.category);
                    const share = Math.round(
                      (item.amount / categoryTotal) * 100,
                    );
                    return (
                      <div
                        key={item.category}
                        className="flex items-center gap-3"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-base-200 text-primary">
                          <TablerIcon icon={category.icon} className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                            <span className="truncate font-medium">
                              {t(category.label)}
                            </span>
                            <span className="shrink-0">
                              <strong>
                                {formatMoney(item.amount, locale)}
                              </strong>
                              <span className="ml-1 text-xs text-base-content/50">
                                {share}%
                              </span>
                            </span>
                          </div>
                          <div
                            className="progress"
                            role="progressbar"
                            aria-label={t("{{category}} spending", {
                              category: t(category.label),
                            })}
                            aria-valuenow={share}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div
                              className="progress-bar progress-primary"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-2 text-center text-sm text-base-content/60">
                  {t("Nothing spent this month yet")}
                </p>
              )}
            </div>
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-3 p-4">
              <h2 className="card-title text-base">
                {t("Recent transactions")}
              </h2>
              {recentExpenses.length ? (
                <div className="flex flex-col gap-2">
                  {recentExpenses.map((expense) => {
                    const category = getFinanceCategory(expense.category);
                    const source = sourceOf(expense);
                    const payer = membersById[expense.paidBy]?.displayName;
                    const title =
                      expense.note || source?.title || t(category.label);
                    const details = (
                      <>
                        <div className="truncate font-medium text-base-content">
                          {title}
                        </div>
                        <div className="truncate text-xs text-base-content/60">
                          {[
                            formatDay(expense.paidAt, locale),
                            payer,
                            expense.coverageStart &&
                              t("Covers {{start}} – {{end}}", {
                                start: formatDay(expense.coverageStart, locale),
                                end: formatDay(expense.coverageEnd, locale),
                              }),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </>
                    );
                    return (
                      <div
                        key={expense.id}
                        className="flex items-center gap-3 rounded-xl bg-base-200/60 p-3"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-base-100 text-primary">
                          <TablerIcon
                            icon={source?.icon ?? category.icon}
                            className="size-5"
                          />
                        </span>
                        {source ? (
                          <Link to={source.path} className="min-w-0 flex-1">
                            {details}
                          </Link>
                        ) : (
                          <div className="min-w-0 flex-1">{details}</div>
                        )}
                        <strong className="shrink-0 text-sm text-base-content">
                          {formatMoney(expense.amount, locale)}
                        </strong>
                        {canChange(expense) && (
                          <div className="flex shrink-0">
                            <button
                              type="button"
                              className="btn btn-circle btn-ghost btn-xs"
                              aria-label={t("Edit payment")}
                              onClick={() =>
                                setDialog({ type: "edit", expense })
                              }
                            >
                              <TablerIcon icon="pencil" className="size-4" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-circle btn-ghost btn-xs text-error"
                              aria-label={t("Delete payment")}
                              onClick={() =>
                                setDialog({ type: "delete", expense })
                              }
                            >
                              <TablerIcon icon="trash" className="size-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-2 text-center text-sm text-base-content/60">
                  {t("No payments recorded yet")}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {dialog?.type === "add" && (
        <FormDialog title={t("Add expense")} onClose={closeDialog}>
          <ExpenseForm
            submitLabel={t("Add expense")}
            onSubmit={handleAdd}
            onCancel={closeDialog}
          />
        </FormDialog>
      )}

      {dialog?.type === "edit" && (
        <FormDialog title={t("Edit payment")} onClose={closeDialog}>
          <ExpenseForm
            initialValues={toFormValues(dialog.expense)}
            submitLabel={t("Save")}
            onSubmit={(values) => handleEdit(dialog.expense, values)}
            onCancel={closeDialog}
          />
        </FormDialog>
      )}

      {dialog?.type === "pay" && (
        <FormDialog
          title={t("Mark {{title}} as paid", { title: dialog.document.title })}
          onClose={closeDialog}
        >
          <ExpenseForm
            initialValues={getPaymentDefaults(dialog.document)}
            showCategory={false}
            coverage={isRecurringBill(dialog.document) ? "always" : "none"}
            submitLabel={t("Mark as paid")}
            onSubmit={(payment) => handlePay(dialog.document, payment)}
            onCancel={closeDialog}
          />
        </FormDialog>
      )}

      {dialog?.type === "delete" && (
        <FormDialog title={t("Delete payment")} onClose={closeDialog}>
          <div className="flex flex-col gap-4">
            <p className="text-sm text-base-content/70">
              {t(
                "Delete this payment of {{amount}}? It will no longer count in Finance.",
                { amount: formatMoney(dialog.expense.amount, locale) },
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeDialog}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="btn btn-error"
                onClick={() => handleDelete(dialog.expense)}
              >
                {t("Delete")}
              </button>
            </div>
          </div>
        </FormDialog>
      )}
    </AppLayout>
  );
}

export default FinancePage;
