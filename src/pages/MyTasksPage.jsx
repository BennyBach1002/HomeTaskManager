import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import {
  HiArrowLeft,
  HiMiniBarsArrowDown,
  HiMiniCheckBadge,
  HiMiniChevronRight,
  HiMiniLockClosed,
  HiMiniUserCircle,
  HiPlus,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import FormDialog from "../components/FormDialog";
import { createTask, updateTask } from "../services/firebase";
import { STATUS_META, getTaskStatus } from "../components/Taskstatus";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "No date";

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
  return (
    <div className="sort-bar" role="group" aria-label="Sort tasks">
      <HiMiniBarsArrowDown className="sort-bar-icon" aria-hidden="true" />
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={`sort-chip ${value === option ? "active" : ""}`}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {SORT_LABELS[option]}
        </button>
      ))}
    </div>
  );
}

// Stable references so selectors and the animation hook do not re-run.
const NO_MEMBERS = {};
const LIST_ANIMATION = { duration: 300, easing: "ease-in-out" };

function MyTasksPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [mySort, setMySort] = useState("urgency");
  const [availableSort, setAvailableSort] = useState("urgency");
  const [allSort, setAllSort] = useState("urgency");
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
    try {
      await updateTask(task.id, {
        assignedTo: task.assignedTo === uid ? null : uid,
      });
    } catch {
      // Already logged in the service. The listener keeps the UI correct.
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
      });
    } catch {
      return; // Already logged in the service. Keep the form open.
    }

    setTitle("");
    setDescription("");
    setCategory("");
    setDueDate("");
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
    const { label, Icon } = STATUS_META[status];

    const assignee = getAssignee(task);
    const photo = assignee?.profilePicture || null;
    const assigneeName = assignee?.displayName || "Assigned member";
    const statusTitle =
      status === "taken" && assignee?.displayName
        ? `Taken by ${assignee.displayName}`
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
      ? "Completed, can't be changed"
      : takenByOther
        ? `Taken by ${assigneeName}`
        : "Sign in to take tasks";

    return (
      <div
        key={task.id}
        className={`task-row task-object-row ${available ? "available-row" : ""} ${isDone ? "done" : ""}`}
      >
        <div className="task-lead">
          <span
            className={`task-status is-${status}`}
            role="img"
            aria-label={statusTitle}
            title={statusTitle}
          >
            {photoReplacesIcon ? (
              <img className="task-status-photo" src={photo} alt="" />
            ) : (
              <Icon className="task-status-icon" />
            )}
          </span>

          {showAssigneeBelow && (
            <span className="task-assignee" title={assigneeName}>
              {photo ? (
                <img src={photo} alt={assigneeName} />
              ) : (
                <HiMiniUserCircle
                  className="task-assignee-icon"
                  role="img"
                  aria-label={assigneeName}
                />
              )}
            </span>
          )}
        </div>

        <div
          className="task-copy task-object-copy"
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
          <div className="task-name-row">
            <div className="task-title">{task.title}</div>
            <div className="task-date-pill">{formatDate(task.dueDate)}</div>
          </div>
          <div className="task-meta-row">
            <span>Due: {formatDate(task.dueDate)}</span>
            <span>Issued: {formatDate(task.createdAt)}</span>
          </div>
          <div className="task-tag-list">
            {task.category && <span className="task-tag">{task.category}</span>}
          </div>
          {showSummary && (
            <div className="task-summary">{task.description}</div>
          )}
        </div>

        <div className="task-side">
          <span className="task-arrow">
            <HiMiniChevronRight className="task-arrow-icon" />
          </span>
          {lockReason ? (
            <span
              className={`task-mine-lock is-${lockReason}`}
              role="img"
              aria-label={lockLabel}
              title={lockLabel}
            >
              <HiMiniLockClosed className="task-mine-lock-icon" />
            </span>
          ) : (
            <input
              type="checkbox"
              className="task-mine-check"
              checked={isMine}
              onChange={() => handleAssignToggle(task)}
              aria-label={
                isMine
                  ? `Unassign ${task.title} from me`
                  : `Assign ${task.title} to me`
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
    const { label, Icon } = STATUS_META[getTaskStatus(task)];

    return (
      <div
        key={task.id}
        className="task-row task-summary-row done"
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
          className="task-check"
          role="img"
          aria-label={label}
          title={label}
        >
          <Icon className="task-check-icon" />
        </span>
        <div className="task-copy">
          <div className="task-title">{task.title}</div>
        </div>
        <span className="task-arrow">
          <HiMiniChevronRight className="task-arrow-icon" />
        </span>
      </div>
    );
  };

  const header = (
    <div className="top-bar">
      <div className="header-nav">
        <Link to="/" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        <div>
          <div className="section-title">My Task</div>
          <div className="section-subtitle">Available tasks</div>
        </div>
      </div>
      {canAddTasks && (
        <button
          className="icon-button"
          type="button"
          aria-label="Add task"
          onClick={() => setIsFormOpen(true)}
        >
          <HiPlus className="icon-base" />
        </button>
      )}
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="tasks-screen">
      {loading ? (
        <div className="loading-shell">
          <div className="skeleton-card short" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : (
        <>
          <section className="content-panel task-page-panel" ref={myCardRef}>
            <div className="panel-header compact">
              <div>
                <h2>My tasks</h2>
                <small>
                  {myCompletedCount} of {myAssigned.length} complete
                </small>
              </div>
            </div>

            <div className="progress-bar">
              <span
                style={{
                  width: `${myAssigned.length ? (myCompletedCount / myAssigned.length) * 100 : 0}%`,
                }}
              />
            </div>

            <SortBar value={mySort} onChange={setMySort} options={OPEN_SORTS} />

            {completedTaskList.length > 0 && (
              <div className="task-completed">
                <div className="task-completed-header">
                  <HiMiniCheckBadge className="task-completed-icon" />
                  <span>Completed</span>
                  <span className="task-completed-count">
                    {completedTaskList.length}
                  </span>
                </div>
                <div className="tasks-list compact-list" ref={completedListRef}>
                  {sortedCompleted.map((task) => renderCompactRow(task))}
                </div>
              </div>
            )}

            <div className="tasks-list compact-list" ref={myListRef}>
              {myTaskList.length ? (
                sortedMyTasks.map((task) => renderTaskRow(task))
              ) : (
                <p className="empty-state">
                  {myAssigned.length
                    ? "All your tasks are done"
                    : "No tasks assigned to you"}
                </p>
              )}
            </div>
          </section>

          <section className="content-panel task-page-panel">
            <div className="panel-header compact">
              <div>
                <h2>Available tasks</h2>
              </div>
            </div>
            <SortBar
              value={availableSort}
              onChange={setAvailableSort}
              options={OPEN_SORTS}
            />
            <div className="tasks-list compact-list" ref={availableListRef}>
              {availableTaskList.length ? (
                sortedAvailable.map((task) =>
                  renderTaskRow(task, { available: true, showSummary: false }),
                )
              ) : (
                <p className="empty-state">Currently no tasks</p>
              )}
            </div>
          </section>

          <section className="content-panel task-page-panel">
            <div className="panel-header compact">
              <div>
                <h2>All tasks</h2>
              </div>
            </div>

            <SortBar
              value={allSort}
              onChange={setAllSort}
              options={ALL_SORTS}
            />
            <div className="tasks-list compact-list" ref={allListRef}>
              {tasks.length ? (
                sortedAll.map((task) => renderTaskRow(task))
              ) : (
                <p className="empty-state">Currently no tasks</p>
              )}
            </div>
          </section>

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
        <FormDialog title="Add task" onClose={() => setIsFormOpen(false)}>
          <form className="item-form" onSubmit={handleAddTask}>
            <label className="item-form-field">
              <span>Title</span>
              <input
                autoFocus
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                required
              />
            </label>
            <label className="item-form-field">
              <span>Description</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                maxLength={1000}
                required
              />
            </label>
            <label className="item-form-field">
              <span>Category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              >
                <option value="" disabled>
                  Select a category
                </option>
                {TASK_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="item-form-field">
              <span>Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </label>
            <div className="item-form-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => setIsFormOpen(false)}
              >
                Cancel
              </button>
              <button className="primary-button" type="submit">
                Add task
              </button>
            </div>
          </form>
        </FormDialog>
      )}
    </AppLayout>
  );
}

export default MyTasksPage;
