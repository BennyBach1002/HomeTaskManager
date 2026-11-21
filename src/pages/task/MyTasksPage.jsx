import { Alert } from "../../components/Alert.jsx";
import { useTranslation } from "../../i18n.js";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { useMemberLookup } from "../../hooks/useMemberLookup.js";
import { selectIsAdmin } from "../../store/authSlice.js";
import {
  selectAvailableTasks,
  selectMyAssignedTasks,
  selectMyCompletedTasks,
  selectMyOpenTasks,
} from "../../store/tasksSlice.js";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import AppLayout from "../../components/AppLayout.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import ErrorScreen from "../../components/ErrorScreen.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import { updateTask } from "../../services/firebase/index.js";
import { AddTaskDialog } from "./AddTaskDialog.jsx";
import { TaskRow } from "./TaskRow.jsx";
import { CompactTaskRow } from "../../components/CompactTaskRow.jsx";
import { getTaskStatus } from "../../components/Taskstatus.jsx";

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

// Stable reference so the animation hook does not re-run.
const LIST_ANIMATION = { duration: 300, easing: "ease-in-out" };

function MyTasksPage() {
  const { t } = useTranslation();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [mySort, setMySort] = useState("urgency");
  const [availableSort, setAvailableSort] = useState("urgency");
  const [allSort, setAllSort] = useState("urgency");
  const [taskActionError, setTaskActionError] = useState("");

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
  const canAddTasks = useSelector(selectIsAdmin);
  const uid = useSelector((state) => state.auth.user?.uid);
  const getMember = useMemberLookup();
  const getAssignee = useCallback(
    (task) => getMember(task.assignedTo),
    [getMember],
  );

  // Task rules live in tasksSlice so this page and Home always agree.
  const myAssigned = useSelector(selectMyAssignedTasks);
  const myTaskList = useSelector(selectMyOpenTasks);
  const completedTaskList = useSelector(selectMyCompletedTasks);
  const availableTaskList = useSelector(selectAvailableTasks);
  const myCompletedCount = completedTaskList.length;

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
        <Alert type="error" message={taskActionError} className="mt-3" />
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
                    {sortedCompleted.map((task) => (
                      <CompactTaskRow key={task.id} task={task} dimmed />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2" ref={myListRef}>
                {myTaskList.length ? (
                  sortedMyTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      assignee={getAssignee(task)}
                      onToggleAssign={handleAssignToggle}
                    />
                  ))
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
                  sortedAvailable.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      assignee={getAssignee(task)}
                      available
                      showSummary={false}
                      onToggleAssign={handleAssignToggle}
                    />
                  ))
                ) : (
                  <p className="py-3 text-center text-sm text-base-content/60">
                    {t("Currently no tasks")}
                  </p>
                )}
              </div>
            </div>
          </section>

          {canAddTasks && (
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
                    sortedAll.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        assignee={getAssignee(task)}
                        onToggleAssign={handleAssignToggle}
                      />
                    ))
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

      {isFormOpen && <AddTaskDialog onClose={() => setIsFormOpen(false)} />}
    </AppLayout>
  );
}

export default MyTasksPage;
