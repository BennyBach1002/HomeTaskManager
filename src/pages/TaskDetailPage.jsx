import { useTranslation } from "../i18n.js";
import { useSelector } from "react-redux";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import { updateTask } from "../services/firebase";
import { STATUS_META, getTaskStatus } from "../components/Taskstatus";
import TablerIcon from "../components/TablerIcon";
import ErrorScreen from "../components/ErrorScreen";
import { getLocale } from "../i18n";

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
        <strong className={isEmpty ? "font-medium text-base-content/60" : "font-semibold text-base-content"}>
          {name}
        </strong>
      </div>
    </div>
  );
}

function TaskDetailPage() {
  const { t } = useTranslation();
  const [actionError, setActionError] = useState("");
  const locale = getLocale();
  const { taskId } = useParams();
  const task = useSelector((state) =>
    state.tasks.items.find((item) => item.id === taskId),
  );
  const loading = useSelector((state) => state.tasks.loading);
  const tasksError = useSelector((state) => state.tasks.error);
  const user = useSelector((state) => state.auth.user);
  // Household members by uid, filled by a listener in App.
  const membersById = useSelector((state) => state.members?.byId ?? NO_MEMBERS);
  const uid = user?.uid;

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

  // Same rules as the tickbox on the task list.
  function handleTake() {
    if (!uid || isDone || task.assignedTo) return;
    applyUpdate({ assignedTo: uid });
  }

  function handleRelease() {
    if (!isMine || isDone) return;
    applyUpdate({ assignedTo: null });
  }

  // Only the assignee can change the completion status.
  function handleDone() {
    if (!isMine || isDone) return;
    applyUpdate({ status: "completed" });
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
              <TablerIcon icon="arrow-back-up" className="size-5" />{t("Reopen task")}</button>
          )}
        </div>
      );
    }

    if (!task.assignedTo) {
      return (
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={handleTake}>
            <TablerIcon icon="user-plus" className="size-5" />{t("Take task")}</button>
        </div>
      );
    }

    if (isMine) {
      return (
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={handleDone}>
            <TablerIcon icon="circle-check" className="size-5" />{t("Mark as done")}</button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleRelease}
          >
            <TablerIcon icon="user-minus" className="size-5" />{t("Release task")}</button>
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
            <div className="text-lg font-bold text-base-content">{t("Task details")}</div>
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
        <p className="alert alert-soft alert-error mt-3 break-words" role="alert">
          {actionError}
        </p>
      )}
      {loading ? (
        <SkeletonScreen />
      ) : !task ? (
        <div className="py-8 text-center text-sm text-base-content/60">{t("Task not found.")}</div>
      ) : (
        <section className="card mt-2 bg-base-100 shadow-sm">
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
                <span className="block text-xs text-base-content/60">{t("Due date")}</span>
                <strong className="mt-1 block text-sm text-base-content">
                  {formatDate(task.dueDate, locale, t("Not set"))}
                </strong>
                {dueNote && (
                  <small className="mt-1 block text-warning">{dueNote}</small>
                )}
              </div>
              <div className="rounded-xl bg-base-200/50 p-3">
                <span className="block text-xs text-base-content/60">{t("Issue date")}</span>
                <strong className="mt-1 block text-sm text-base-content">
                  {formatDate(task.createdAt, locale, t("No date"))}
                </strong>
              </div>
              <div className="rounded-xl bg-base-200/50 p-3">
                <span className="block text-xs text-base-content/60">{t("Status")}</span>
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
              <span className="text-sm font-semibold text-base-content">{t("Description")}</span>
              <p className="whitespace-pre-wrap text-sm text-base-content/80">
                {task.description || t("No description")}
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-semibold text-base-content">{t("Category")}</span>
              <div>
                <span className="badge badge-outline">
                  {task.category || t("No category")}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}
    </AppLayout>
  );
}

export default TaskDetailPage;
