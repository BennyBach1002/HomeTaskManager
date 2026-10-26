import { useTranslation } from "../../i18n.js";
import { useDispatch, useSelector } from "react-redux";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import {
  completeTask,
  deleteTask,
  updateTask,
} from "../../services/firebase/index.js";
import FormDialog from "../../components/form/FormDialog.jsx";
import { ExpenseForm } from "../../components/form/ExpenseForm.jsx";
import {
  taskFinanceCategory,
  taskUsuallyCostsMoney,
} from "../../services/finance/categories.js";
import { formatMoney } from "../../services/finance/currency.js";
import { STATUS_META, getTaskStatus } from "../../components/Taskstatus.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import ErrorScreen from "../../components/ErrorScreen.jsx";
import { getLocale } from "../../i18n.js";
import { removeTask } from "../../store/tasksSlice.js";

const NO_MEMBERS = {};

const formatDate = (value, locale, fallback = "Not set") =>
  value
    ? new Date(value).toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : fallback;

// Whole days from today to the due date (negative = in the past).
const dayDiff = (value) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(value);
  due.setHours(0, 0, 0, 0);
  return Math.round((due - today) / 86400000);
};

const getDueNote = (task, status, locale, t) => {
  if (!task.dueDate || status === "done") return null;
  const days = dayDiff(task.dueDate);
  const relativeDate = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
  }).format(days, "day");
  return status === "overdue"
    ? t("Overdue, {{date}}", { date: relativeDate })
    : t("Due {{date}}", { date: relativeDate });
};

function PersonRow({ label, person, name, isEmpty = false }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-base-200/50 p-3">
      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-base-200 text-base-content/50">
        {person?.profilePicture ? (
          <img
            className="size-full object-cover"
            src={person.profilePicture}
            alt=""
          />
        ) : (
          <TablerIcon icon="user-circle" className="size-full p-1" />
        )}
      </span>
      <div className="min-w-0">
        <span className="block text-xs text-base-content/60">{label}</span>
        <strong
          className={
            isEmpty
              ? "font-medium text-base-content/60"
              : "font-semibold text-base-content"
          }
        >
          {name}
        </strong>
      </div>
    </div>
  );
}

function TaskDetailPage() {
  const { t } = useTranslation();
  const [actionError, setActionError] = useState("");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSpendOpen, setIsSpendOpen] = useState(false);
  const [deleteExpenseToo, setDeleteExpenseToo] = useState(false);
  const locale = getLocale();
  const { taskId } = useParams();
  const task = useSelector((state) =>
    state.tasks.items.find((item) => item.id === taskId),
  );
  const expense = useSelector((state) =>
    task?.expenseId
      ? state.expenses.items.find((item) => item.id === task.expenseId)
      : null,
  );
  const loading = useSelector((state) => state.tasks.loading);
  const tasksError = useSelector((state) => state.tasks.error);
  const user = useSelector((state) => state.auth.user);
  const userIsAdmin = user?.role === "admin";
  // Household members by uid, filled by a listener in App.
  const membersById = useSelector((state) => state.members?.byId ?? NO_MEMBERS);
  const uid = user?.uid;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const getPerson = (id) =>
    id ? (membersById[id] ?? (id === uid ? user : null)) : null;

  const personName = (id, fallback) => {
    if (!id) return fallback;
    const name = getPerson(id)?.displayName;
    if (id === uid) return name ? t("{{name}} (you)", { name }) : t("You");
    return name || t("Household member");
  };

  const status = task ? getTaskStatus(task) : "pending";
  const { Icon } = STATUS_META[status];
  const label = t(STATUS_META[status].label);
  const statusBadge = {
    done: "badge-success",
    overdue: "badge-error",
    taken: "badge-info",
    pending: "badge-neutral",
  }[status];
  const isDone = task?.status === "completed";
  const isMine = Boolean(uid) && task?.assignedTo === uid;
  const assigneeName = personName(task?.assignedTo, t("Unassigned"));
  const dueNote = task ? getDueNote(task, status, locale, t) : null;

  if (!loading && tasksError) {
    return (
      <ErrorScreen
        message={t("Could not load tasks: {{error}}", { error: tasksError })}
      />
    );
  }

  async function applyUpdate(updates) {
    setActionError("");
    try {
      await updateTask(task.id, updates);
    } catch {
      setActionError(t("Could not update this task. Please try again."));
    }
  }

  const handleDelete = async () => {
    try {
      // 1. Delete from Firestore & clean up user's myTasks array
      await deleteTask(taskId, { withExpense: deleteExpenseToo });

      // 2. Remove from Redux state store
      dispatch(removeTask(taskId));

      // 3. Close modal and navigate back
      setIsDeleteModalOpen(false);
      navigate("/tasks");
    } catch {
      setActionError(t("Failed to delete task. Please try again."));
      setIsDeleteModalOpen(false);
    }
  };

  // Same rules as the tickbox on the task list.
  function handleTake() {
    if (!uid || isDone || task.assignedTo) return;
    applyUpdate({ assignedTo: uid });
  }

  function handleRelease() {
    if (!isMine || isDone) return;
    applyUpdate({ assignedTo: null });
  }

  // Only the assignee can change the completion status. Tasks that usually
  // cost money ask what was spent first (once: a reopened task keeps its expense).
  function handleDone() {
    if (!isMine || isDone) return;
    if (!task.expenseId && taskUsuallyCostsMoney(task)) {
      setIsSpendOpen(true);
      return;
    }
    handleComplete(null).catch(() =>
      setActionError(t("Could not update this task. Please try again.")),
    );
  }

  async function handleComplete(spend) {
    setActionError("");
    await completeTask(task, spend, { createdBy: uid });
    setIsSpendOpen(false);
  }

  function handleReopen() {
    if (!isMine || !isDone) return;
    applyUpdate({ status: "pending" });
  }

  const renderActions = () => {
    if (!uid) {
      return (
        <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-3 text-sm text-base-content/70">
          <TablerIcon icon="lock" className="size-5" />
          <span>{t("Sign in to take or complete tasks.")}</span>
        </div>
      );
    }

    if (isDone) {
      return (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-1 items-center gap-2 text-sm text-base-content/70">
            <TablerIcon icon="lock" className="size-5" />
            <span>
              {isMine
                ? t("Completed. You can reopen it if needed.")
                : task.assignedTo
                  ? t("Completed. Only {{name}} can reopen it.", {
                      name: assigneeName,
                    })
                  : t("Completed.")}
            </span>
          </div>
          {isMine && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleReopen}
            >
              <TablerIcon icon="arrow-back-up" className="size-5" />
              {t("Reopen task")}
            </button>
          )}
        </div>
      );
    }

    if (!task.assignedTo) {
      return (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleTake}
          >
            <TablerIcon icon="user-plus" className="size-5" />
            {t("Take task")}
          </button>
        </div>
      );
    }

    if (isMine) {
      return (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleDone}
          >
            <TablerIcon icon="circle-check" className="size-5" />
            {t("Mark as done")}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleRelease}
          >
            <TablerIcon icon="user-minus" className="size-5" />
            {t("Release task")}
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-3 text-sm text-base-content/70">
        <TablerIcon icon="lock" className="size-5" />
        <span>
          {t("Taken by {{name}}. Only they can mark it done.", {
            name: assigneeName,
          })}
        </span>
      </div>
    );
  };

  const header = (
    <div className="flex items-center gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/tasks"
          className="btn btn-circle btn-ghost btn-sm"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        {task && (
          <div className="min-w-0">
            <div className="text-lg font-bold text-base-content">
              {t("Task details")}
            </div>
            <div className="truncate text-sm text-base-content/60">
              {task.title}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="task-detail-shell">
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
      ) : !task ? (
        <div className="py-8 text-center text-sm text-base-content/60">
          {t("Task not found.")}
        </div>
      ) : (
        <div className="flex flex-col gap-4 py-3">
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-5 p-4 sm:p-6">
              <div className="flex items-center gap-3">
                <span
                  className={`badge badge-soft ${statusBadge} size-12 shrink-0 rounded-2xl p-0`}
                  role="img"
                  aria-label={label}
                  title={label}
                >
                  <Icon className="size-7" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`badge badge-soft ${statusBadge} badge-sm`}>
                    {label}
                  </div>
                  <h2 className="mt-1 break-words text-xl font-bold text-base-content">
                    {task.title || t("Untitled task")}
                  </h2>
                </div>
                <span
                  className={`shrink-0 ${isDone ? "text-success" : "text-base-content/40"}`}
                  role="img"
                  aria-label={t(isDone ? "Completed" : "Not completed")}
                >
                  {isDone ? (
                    <TablerIcon icon="circle-check" className="size-6" />
                  ) : (
                    <TablerIcon icon="circle-minus" className="size-6" />
                  )}
                </span>
              </div>

              {renderActions()}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-base-200/50 p-3">
                  <span className="block text-xs text-base-content/60">
                    {t("Due date")}
                  </span>
                  <strong className="mt-1 block text-sm text-base-content">
                    {formatDate(task.dueDate, locale, t("Not set"))}
                  </strong>
                  {dueNote && (
                    <small className="mt-1 block text-warning">{dueNote}</small>
                  )}
                </div>
                <div className="rounded-xl bg-base-200/50 p-3">
                  <span className="block text-xs text-base-content/60">
                    {t("Issue date")}
                  </span>
                  <strong className="mt-1 block text-sm text-base-content">
                    {formatDate(task.createdAt, locale, t("No date"))}
                  </strong>
                </div>
                <div className="rounded-xl bg-base-200/50 p-3">
                  <span className="block text-xs text-base-content/60">
                    {t("Status")}
                  </span>
                  <strong className="mt-1 flex items-center gap-1.5 text-sm text-base-content">
                    <Icon className="size-4" />
                    {label}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <PersonRow
                  label={t("Issued by")}
                  person={getPerson(task.createdBy)}
                  name={personName(task.createdBy, t("Unknown"))}
                />
                <PersonRow
                  label={t("Assigned to")}
                  person={getPerson(task.assignedTo)}
                  name={assigneeName}
                  isEmpty={!task.assignedTo}
                />
              </div>

              <div className="space-y-2">
                <span className="text-sm font-semibold text-base-content">
                  {t("Description")}
                </span>
                <p className="whitespace-pre-wrap text-sm text-base-content/80">
                  {task.description || t("No description")}
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-sm font-semibold text-base-content">
                  {t("Category")}
                </span>
                <div>
                  <span className="badge badge-outline">
                    {task.category || t("No category")}
                  </span>
                </div>
              </div>

              {(task.estimatedCost != null || task.expenseId) && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-base-200/50 p-3">
                    <span className="block text-xs text-base-content/60">
                      {t("Estimated cost")}
                    </span>
                    <strong className="mt-1 block text-sm text-base-content">
                      {task.estimatedCost != null
                        ? formatMoney(task.estimatedCost, locale)
                        : t("Not set")}
                    </strong>
                  </div>
                  <Link
                    to="/finance"
                    className="rounded-xl bg-base-200/50 p-3 transition hover:bg-base-200"
                  >
                    <span className="block text-xs text-base-content/60">
                      {t("Spent")}
                    </span>
                    <strong className="mt-1 block text-sm text-base-content">
                      {expense
                        ? formatMoney(expense.amount, locale)
                        : t("Not recorded")}
                    </strong>
                  </Link>
                </div>
              )}

              {userIsAdmin && (
                <div className="pt-2 border-t border-base-content/10">
                  <button
                    type="button"
                    className="btn btn-error btn-soft w-full gap-2"
                    onClick={() => setIsDeleteModalOpen(true)}
                  >
                    <span className="icon-[tabler--trash] size-5"></span>
                    {t("Delete Task")}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* FlyonUI Confirmation Modal */}
          {isDeleteModalOpen && (
            <div className="overlay modal modal-open fixed inset-0 z-50 flex items-center justify-center bg-black/50">
              <div className="modal-dialog max-w-md w-full p-4">
                <div className="modal-content bg-base-100 rounded-xl shadow-lg p-6 space-y-4">
                  <div className="flex items-center gap-3 text-error">
                    <span className="icon-[tabler--alert-triangle] size-7"></span>
                    <h3 className="text-lg font-bold text-base-content">
                      {t("Delete Task")}
                    </h3>
                  </div>

                  <p className="text-sm text-base-content/70">
                    {t(
                      "Are you sure you want to delete this task? This action cannot be undone.",
                    )}
                  </p>

                  {task.expenseId && (
                    <label className="flex cursor-pointer items-center gap-3 text-sm">
                      <input
                        className="checkbox checkbox-error checkbox-sm"
                        type="checkbox"
                        checked={deleteExpenseToo}
                        onChange={(event) =>
                          setDeleteExpenseToo(event.target.checked)
                        }
                      />
                      <span>{t("Also delete the money spent on this task")}</span>
                    </label>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setIsDeleteModalOpen(false)}
                    >
                      {t("Cancel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-error"
                      onClick={handleDelete}
                    >
                      {t("Delete")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isSpendOpen && (
            <FormDialog
              title={t("How much did you spend?")}
              onClose={() => setIsSpendOpen(false)}
            >
              <ExpenseForm
                initialValues={{
                  amount: task.estimatedCost ?? "",
                  category: taskFinanceCategory(task.category),
                }}
                coverage="none"
                hint={t(
                  "This is added to Finance. Skip if nothing was spent.",
                )}
                submitLabel={t("Save and mark done")}
                secondaryLabel={t("Skip")}
                onSecondary={() => handleComplete(null)}
                onSubmit={(spend) => handleComplete(spend)}
                onCancel={() => setIsSpendOpen(false)}
              />
            </FormDialog>
          )}
        </div>
      )}
    </AppLayout>
  );
}

export default TaskDetailPage;
