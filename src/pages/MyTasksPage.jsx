import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  HiArrowLeft,
  HiMiniCheckCircle,
  HiMiniChevronRight,
  HiMiniClock,
  HiMiniExclamationCircle,
  HiMiniUserCircle,
  HiPlus,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import FormDialog from "../components/FormDialog";
import { createTask, updateTask } from "../services/firebase";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "No date";

// Display status only. Priority: Done > Overdue > Taken > Pending.
const STATUS_META = {
  done: { label: "Done", Icon: HiMiniCheckCircle },
  overdue: { label: "Overdue", Icon: HiMiniExclamationCircle },
  taken: { label: "Taken", Icon: HiMiniUserCircle },
  pending: { label: "Pending", Icon: HiMiniClock },
};

const getTaskStatus = (task) => {
  if (task.status === "completed") return "done";
  if (task.dueDate) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (new Date(task.dueDate) < startOfToday) return "overdue";
  }
  return task.assignedTo ? "taken" : "pending";
};

function MyTasksPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [dueDate, setDueDate] = useState("");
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

  // Tasks come from the single listener in App (observeTasks -> Redux).
  const tasks = useSelector((state) => state.tasks.items);
  const loading = useSelector((state) => state.tasks.loading);
  const user = useSelector((state) => state.auth.user);
  const uid = user?.uid;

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

  // Pending tasks that are not already shown in "My tasks".
  const availableTaskList = useMemo(() => {
    const myIds = new Set(myTaskList.map((task) => task.id));
    return tasks.filter(
      (task) => task.status === "pending" && !myIds.has(task.id),
    );
  }, [tasks, myTaskList]);

  // const groceryItems = useMemo(
  //   () =>
  //     tasks
  //       .filter((task) => task.category?.toLowerCase() === "kitchen")
  //       .map((task) => task.title),
  //   [tasks],
  // );

  // Quick action: tick = assigned to me, untick = not mine.
  async function handleAssignToggle(task) {
    if (!uid) return;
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

  const renderTaskRow = (task, { available = false, showSummary = true } = {}) => {
    const isMine = Boolean(uid) && task.assignedTo === uid;
    const status = getTaskStatus(task);
    const { label, Icon } = STATUS_META[status];

    return (
      <div
        key={task.id}
        className={`task-row task-object-row ${available ? "available-row" : ""} ${task.status === "completed" ? "done" : ""}`}
      >
        <span
          className={`task-status is-${status}`}
          role="img"
          aria-label={label}
          title={label}
        >
          <Icon className="task-status-icon" />
        </span>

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
        <span className="task-arrow">
          <HiMiniChevronRight className="task-arrow-icon" />
        </span>

        <input
          type="checkbox"
          className="task-mine-check"
          checked={isMine}
          disabled={!uid}
          onChange={() => handleAssignToggle(task)}
          aria-label={
            isMine
              ? `Unassign ${task.title} from me`
              : `Assign ${task.title} to me`
          }
        />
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
      <button
        className="icon-button"
        type="button"
        aria-label="Add task"
        onClick={() => setIsFormOpen(true)}
      >
        <HiPlus className="icon-base" />
      </button>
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
          <section className="content-panel task-page-panel">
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

            <div className="tasks-list compact-list">
              {myTaskList.length ? (
                myTaskList.map((task) => renderTaskRow(task))
              ) : (
                <p className="empty-state">No tasks assigned to you</p>
              )}
            </div>
          </section>

          <section className="content-panel task-page-panel">
            <div className="panel-header compact">
              <div>
                <h2>Available tasks</h2>
              </div>
            </div>
            <div className="tasks-list compact-list">
              {availableTaskList.length ? (
                availableTaskList.map((task) =>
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

            <div className="tasks-list compact-list">
              {tasks.length ? (
                tasks.map((task) => renderTaskRow(task))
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