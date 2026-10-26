import { useTranslation } from "../../i18n.js";
import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import AppLayout from "../../components/AppLayout.jsx";
import FormDialog from "../../components/form/FormDialog.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import ErrorScreen from "../../components/ErrorScreen.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import { createTask, updateTask } from "../../services/firebase/index.js";
import { STATUS_META, getTaskStatus } from "../../components/Taskstatus.jsx";
import { getLocale } from "../../i18n.js";

const formatDate = (value, locale, fallback) =>
  value
    ? new Date(value).toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : fallback;

// ---- Sorting ----------------------------------------------------------
const STATUS_ORDER = { overdue: 0, pending: 1, taken: 2, done: 3 };
const NO_DUE = Number.MAX_SAFE_INTEGER;

const dueTime = (task) =>
  task.dueDate ? new Date(task.dueDate).getTime() : NO_DUE;

// Overdue always first, then nearest deadline, then no deadline, then done.
const urgencyRank = (task) => {
  const status = getTaskStatus(task);
  if (status === "overdue") return 0;
  if (status === "done") return 3;
  return task.dueDate ? 1 : 2;
};

const compareUrgency = (a, b) =>
  urgencyRank(a) - urgencyRank(b) || dueTime(a) - dueTime(b);

const compareText = (x, y) =>
  x.localeCompare(y, undefined, { sensitivity: "base" });

// Alphabetical, with empty values always last.
const compareNamed = (x, y) => {
  if (!x !== !y) return x ? -1 : 1;
  return compareText(x, y);
};

const sortTasks = (list, sortKey, getAssignee) => {
  const comparers = {
    urgency: compareUrgency,
    status: (a, b) =>
      STATUS_ORDER[getTaskStatus(a)] - STATUS_ORDER[getTaskStatus(b)],
    category: (a, b) => compareNamed(a.category || "", b.category || ""),
    assignee: (a, b) =>
      compareNamed(
        a.assignedTo ? getAssignee(a)?.displayName || "Assigned member" : "",
        b.assignedTo ? getAssignee(b)?.displayName || "Assigned member" : "",
      ),
  };
  const compare = comparers[sortKey] ?? compareUrgency;
  // Ties fall back to urgency so equal items stay in deadline order.
  return [...list].sort((a, b) => compare(a, b) || compareUrgency(a, b));
};

const SORT_LABELS = {
  urgency: "Urgency",
  status: "Status",
  category: "Category",
  assignee: "Assignee",
};
// My tasks and Available tasks have no "assignee" sort.
const OPEN_SORTS = ["urgency", "status", "category"];
const ALL_SORTS = ["urgency", "status", "category", "assignee"];

function SortBar({ value, onChange, options }) {
  const { t } = useTranslation();
  return (
    <div
      className="flex flex-wrap items-center gap-2 py-3"
      role="group"
      aria-label={t("Sort tasks")}
    >
      <TablerIcon
        icon="sort-descending"
        className="size-4 text-base-content/60"
        aria-hidden="true"
      />
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={`btn btn-sm ${value === option ? "btn-primary" : "btn-ghost"}`}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {t(SORT_LABELS[option])}
        </button>
      ))}
    </div>
  );
}

// Stable references so selectors and the animation hook do not re-run.
const NO_MEMBERS = {};
const LIST_ANIMATION = { duration: 300, easing: "ease-in-out" };

function MyTasksPage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [mySort, setMySort] = useState("urgency");
  const [availableSort, setAvailableSort] = useState("urgency");
  const [allSort, setAllSort] = useState("urgency");
  const [taskActionError, setTaskActionError] = useState("");
  const navigate = useNavigate();
  const TASK_CATEGORIES = [
    "Cleaning",
    "Kitchen",
    "Laundry",
    "Groceries",
    "Trash & Recycling",
    "Maintenance & Repairs",
    "Garden & Outdoor",
    "Pets",
    "Bills & Admin",
    "Kids & Family",
    "Errands",
    "Organizing",
  ];

  // Animates rows entering, leaving and moving inside each list.
  const [myListRef] = useAutoAnimate(LIST_ANIMATION);
  const [availableListRef] = useAutoAnimate(LIST_ANIMATION);
  const [allListRef] = useAutoAnimate(LIST_ANIMATION);
  const [myCardRef] = useAutoAnimate(LIST_ANIMATION);
  const [completedListRef] = useAutoAnimate(LIST_ANIMATION);

  // Tasks come from the single listener in App (observeTasks -> Redux).
  const tasks = useSelector((state) => state.tasks.items);
  const loading = useSelector((state) => state.tasks.loading);
  const tasksError = useSelector((state) => state.tasks.error);
  const user = useSelector((state) => state.auth.user);
  const canAddTasks = user?.role === "admin";
  // Household members by uid, filled by a listener in App.
  const membersById = useSelector((state) => state.members?.byId ?? NO_MEMBERS);
  const uid = user?.uid;

  const getAssignee = useCallback(
    (task) => {
      if (!task.assignedTo) return null;
      return (
        membersById[task.assignedTo] ?? (task.assignedTo === uid ? user : null)
      );
    },
    [membersById, uid, user],
  );

  // Every task assigned to the signed-in user, any status (used for progress).
  const myAssigned = useMemo(
    () => (uid ? tasks.filter((task) => task.assignedTo === uid) : []),
    [tasks, uid],
  );

  const myCompletedCount = myAssigned.filter(
    (task) => task.status === "completed",
  ).length;

  // Shown in "My tasks": assigned to me and not completed.
  const myTaskList = useMemo(
    () => myAssigned.filter((task) => task.status !== "completed"),
    [myAssigned],
  );

  // Completed tasks assigned to me, shown in their own block under the progress bar.
  const completedTaskList = useMemo(
    () => myAssigned.filter((task) => task.status === "completed"),
    [myAssigned],
  );

  // Pending tasks nobody has taken.
  const availableTaskList = useMemo(
    () => tasks.filter((task) => task.status === "pending" && !task.assignedTo),
    [tasks],
  );

  // Sorted views, one per card.
  const sortedMyTasks = useMemo(
    () => sortTasks(myTaskList, mySort, getAssignee),
    [myTaskList, mySort, getAssignee],
  );
  const sortedCompleted = useMemo(
    () => sortTasks(completedTaskList, mySort, getAssignee),
    [completedTaskList, mySort, getAssignee],
  );
  const sortedAvailable = useMemo(
    () => sortTasks(availableTaskList, availableSort, getAssignee),
    [availableTaskList, availableSort, getAssignee],
  );
  const sortedAll = useMemo(
    () => sortTasks(tasks, allSort, getAssignee),
    [tasks, allSort, getAssignee],
  );

  if (!loading && tasksError) {
    return (
      <ErrorScreen
        message={t("Could not load tasks: {{error}}", { error: tasksError })}
      />
    );
  }

  // const groceryItems = useMemo(
  //   () =>
  //     tasks
  //       .filter((task) => task.category?.toLowerCase() === "kitchen")
  //       .map((task) => task.title),
  //   [tasks],
  // );

  // Quick action: tick = assigned to me, untick = not mine.
  async function handleAssignToggle(task) {
    if (!uid || task.status === "completed") return;
    if (task.assignedTo && task.assignedTo !== uid) return; // taken by someone else
    setTaskActionError("");
    try {
      await updateTask(task.id, {
        assignedTo: task.assignedTo === uid ? null : uid,
      });
    } catch {
      setTaskActionError(t("Could not update this task. Please try again."));
    }
  }

  async function handleAddTask(event) {
    event.preventDefault();
    const taskTitle = title.trim();
    const taskDescription = description.trim();
    const taskCategory = category.trim();
    // Local midnight, so the saved date does not shift across timezones.
    const taskDueDate = dueDate ? new Date(`${dueDate}T00:00`) : null;

    try {
      await createTask({
        title: taskTitle,
        description: taskDescription,
        category: taskCategory,
        status: "pending",
        createdBy: uid,
        dueDate: taskDueDate,
        estimatedCost,
      });
    } catch {
      return; // Already logged in the service. Keep the form open.
    }

    setTitle("");
    setDescription("");
    setCategory("");
    setDueDate("");
    setEstimatedCost("");
    setIsFormOpen(false);
  }

  const renderTaskRow = (
    task,
    { available = false, showSummary = true } = {},
  ) => {
    const isMine = Boolean(uid) && task.assignedTo === uid;
    const takenByOther = Boolean(task.assignedTo) && task.assignedTo !== uid;
    const isDone = task.status === "completed";
    const status = getTaskStatus(task);
    const { Icon } = STATUS_META[status];
    const label = t(STATUS_META[status].label);

    const assignee = getAssignee(task);
    const photo = assignee?.profilePicture || null;
    const assigneeName = assignee?.displayName || t("Assigned member");
    const statusTitle =
      status === "taken" && assignee?.displayName
        ? t("Taken by {{name}}", { name: assignee.displayName })
        : label;

    // Taken: the assignee photo replaces the status icon (icon is the fallback).
    const photoReplacesIcon = status === "taken" && Boolean(photo);
    // Done or Overdue with an assignee: photo (or user icon) sits below the status icon.
    const showAssigneeBelow =
      Boolean(task.assignedTo) && (status === "done" || status === "overdue");

    // When the tickbox cannot be used, show a lock with the reason instead.
    const lockReason = isDone
      ? "done"
      : takenByOther
        ? "taken"
        : !uid
          ? "signed-out"
          : null;
    const lockLabel = isDone
      ? t("Completed, can't be changed")
      : takenByOther
        ? t("Taken by {{name}}", { name: assigneeName })
        : t("Sign in to take tasks");
    const statusBadge = {
      done: "badge-success",
      overdue: "badge-error",
      taken: "badge-info",
      pending: "badge-neutral",
    }[status];

    return (
      <div
        key={task.id}
        className={`flex items-start gap-3 rounded-2xl border p-3 transition-colors ${available ? "border-base-content/10 bg-base-100" : "border-transparent bg-base-200/60"} ${isDone ? "opacity-60" : ""}`}
      >
        <div className="flex shrink-0 flex-col items-center gap-2">
          <span
            className={`badge badge-soft ${statusBadge} size-8 overflow-hidden rounded-xl p-0`}
            role="img"
            aria-label={statusTitle}
            title={statusTitle}
          >
            {photoReplacesIcon ? (
              <img className="size-full object-cover" src={photo} alt="" />
            ) : (
              <Icon className="size-5" />
            )}
          </span>

          {showAssigneeBelow && (
            <span
              className="flex size-6 items-center justify-center overflow-hidden rounded-full text-base-content/50"
              title={assigneeName}
            >
              {photo ? (
                <img
                  className="size-full object-cover"
                  src={photo}
                  alt={assigneeName}
                />
              ) : (
                <TablerIcon
                  icon="user-circle"
                  className="size-full"
                  role="img"
                  aria-label={assigneeName}
                />
              )}
            </span>
          )}
        </div>

        <div
          className="min-w-0 flex-1 cursor-pointer space-y-2"
          onClick={() => navigate(`/tasks/${task.id}`)}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              navigate(`/tasks/${task.id}`);
            }
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="break-words font-semibold text-base-content">
              {task.title}
            </div>
            <span className="badge badge-soft badge-primary shrink-0">
              {formatDate(task.dueDate, locale, t("No date"))}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-base-content/60">
            <span>
              {t("Due:")} {formatDate(task.dueDate, locale, t("No date"))}
            </span>
            <span>
              {t("Issued:")} {formatDate(task.createdAt, locale, t("No date"))}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {task.category && (
              <span className="badge badge-outline badge-sm">
                {task.category}
              </span>
            )}
          </div>
          {showSummary && (
            <div className="line-clamp-3 text-sm text-base-content/70">
              {task.description}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-3 pt-1">
          <span className="text-base-content/40">
            <TablerIcon icon="chevron-right" className="size-5" />
          </span>
          {lockReason ? (
            <span
              className="text-base-content/40"
              role="img"
              aria-label={lockLabel}
              title={lockLabel}
            >
              <TablerIcon icon="lock" className="size-4" />
            </span>
          ) : (
            <input
              type="checkbox"
              className="checkbox checkbox-primary checkbox-sm"
              checked={isMine}
              onChange={() => handleAssignToggle(task)}
              aria-label={
                isMine
                  ? t("Unassign {{task}} from me", { task: task.title })
                  : t("Assign {{task}} to me", { task: task.title })
              }
            />
          )}
        </div>
      </div>
    );
  };

  // One-line row for the Completed block. Same markup and classes as the
  // "My tasks" rows on the Home page, so it picks up the same styling.
  const renderCompactRow = (task) => {
    const { Icon } = STATUS_META[getTaskStatus(task)];
    const label = t(STATUS_META[getTaskStatus(task)].label);
    const compactBadge = {
      done: "badge-success",
      overdue: "badge-error",
      taken: "badge-info",
      pending: "badge-neutral",
    }[getTaskStatus(task)];

    return (
      <div
        key={task.id}
        className="flex cursor-pointer items-center gap-3 rounded-xl bg-base-200/60 p-3 opacity-70 transition hover:bg-base-200"
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/tasks/${task.id}`)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigate(`/tasks/${task.id}`);
          }
        }}
      >
        <span
          className={`badge badge-soft ${compactBadge} size-6 shrink-0 rounded-md p-0`}
          role="img"
          aria-label={label}
          title={label}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1 truncate font-medium text-base-content">
          {task.title}
        </div>
        <span className="shrink-0 text-base-content/50">
          <TablerIcon icon="chevron-right" className="size-5" />
        </span>
      </div>
    );
  };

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
          <div className="truncate text-lg font-bold text-base-content">
            {t("My Tasks")}
          </div>
          <div className="text-sm text-base-content/60">
            {t("Available tasks")}
          </div>
        </div>
      </div>
      {canAddTasks && (
        <button
          className="btn btn-primary btn-circle btn-sm"
          type="button"
          aria-label={t("Add task")}
          onClick={() => setIsFormOpen(true)}
        >
          <TablerIcon icon="plus" className="size-5" />
        </button>
      )}
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="tasks-screen">
      {taskActionError && (
        <p
          className="alert alert-soft alert-error mt-3 break-words"
          role="alert"
        >
          {taskActionError}
        </p>
      )}
      {loading ? (
        <SkeletonScreen />
      ) : (
        <>
          <section className="card mt-4 bg-base-100 shadow-sm" ref={myCardRef}>
            <div className="card-body gap-3 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="card-title text-base">{t("My tasks")}</h2>
                  <small className="text-sm text-base-content/60">
                    {myCompletedCount} {t("of")} {myAssigned.length}{" "}
                    {t(" complete")}
                  </small>
                </div>
              </div>

              <progress
                className="progress progress-primary w-full"
                value={
                  myAssigned.length
                    ? (myCompletedCount / myAssigned.length) * 100
                    : 0
                }
                max="100"
                aria-label={t("Task completion")}
              />

              <SortBar
                value={mySort}
                onChange={setMySort}
                options={OPEN_SORTS}
              />

              {completedTaskList.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-success">
                    <TablerIcon icon="rosette-check" className="size-5" />
                    <span>{t("Completed")}</span>
                    <span className="badge badge-soft badge-success badge-sm">
                      {completedTaskList.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2" ref={completedListRef}>
                    {sortedCompleted.map((task) => renderCompactRow(task))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2" ref={myListRef}>
                {myTaskList.length ? (
                  sortedMyTasks.map((task) => renderTaskRow(task))
                ) : (
                  <p className="py-3 text-center text-sm text-base-content/60">
                    {myAssigned.length
                      ? t("All your tasks are done")
                      : t("No tasks assigned to you")}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="card mt-4 bg-base-100 shadow-sm">
            <div className="card-body gap-2 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="card-title text-base">
                    {t("Available tasks")}
                  </h2>
                </div>
              </div>
              <SortBar
                value={availableSort}
                onChange={setAvailableSort}
                options={OPEN_SORTS}
              />
              <div className="flex flex-col gap-2" ref={availableListRef}>
                {availableTaskList.length ? (
                  sortedAvailable.map((task) =>
                    renderTaskRow(task, {
                      available: true,
                      showSummary: false,
                    }),
                  )
                ) : (
                  <p className="py-3 text-center text-sm text-base-content/60">
                    {t("Currently no tasks")}
                  </p>
                )}
              </div>
            </div>
          </section>

          {user?.role === "admin" && (
            <section className="card mt-4 bg-base-100 shadow-sm">
              <div className="card-body gap-2 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="card-title text-base">{t("All tasks")}</h2>
                  </div>
                </div>

                <SortBar
                  value={allSort}
                  onChange={setAllSort}
                  options={ALL_SORTS}
                />
                <div className="flex flex-col gap-2" ref={allListRef}>
                  {tasks.length ? (
                    sortedAll.map((task) => renderTaskRow(task))
                  ) : (
                    <p className="py-3 text-center text-sm text-base-content/60">
                      {t("Currently no tasks")}
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/*
          <section className="content-panel grocery-panel">
            <div className="panel-header compact">
              <div>
                <h2>Grocery list</h2>
              </div>
            </div>
            <div className="grocery-list">
              {groceryItems.length ? (
                groceryItems.map((item, index) => (
                  <div key={`${item}-${index}`} className="grocery-item">
                    <span className="grocery-dot" />
                    {item}
                  </div>
                ))
              ) : (
                <p className="empty-state">Currently no tasks</p>
              )}
            </div>
          </section>
          */}
        </>
      )}

      {isFormOpen && (
        <FormDialog title={t("Add task")} onClose={() => setIsFormOpen(false)}>
          <form className="flex flex-col gap-4" onSubmit={handleAddTask}>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
              <span>{t("Title")}</span>
              <input
                className="input input-bordered w-full"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
              <span>{t("Description")}</span>
              <textarea
                className="textarea textarea-bordered w-full"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                maxLength={1000}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
              <span>{t("Category")}</span>
              <select
                className="select select-bordered w-full"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              >
                <option value="" disabled>
                  {t("Select a category")}
                </option>
                {TASK_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
              <span>{t("Due date")}</span>
              <input
                className="input input-bordered w-full"
                type="date"
                class="input"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
              <span>{t("Estimated cost (VND, optional)")}</span>
              <input
                className="input input-bordered w-full"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={estimatedCost}
                onChange={(event) => setEstimatedCost(event.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => setIsFormOpen(false)}
              >
                {t("Cancel")}
              </button>
              <button className="btn btn-primary" type="submit">
                {t("Add task")}
              </button>
            </div>
          </form>
        </FormDialog>
      )}
    </AppLayout>
  );
}

export default MyTasksPage;
