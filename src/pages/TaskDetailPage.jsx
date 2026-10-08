import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import {
  HiArrowLeft,
  HiMiniArrowUturnLeft,
  HiMiniCheckCircle,
  HiMiniLockClosed,
  HiMiniUserCircle,
  HiMiniUserMinus,
  HiMiniUserPlus,
  HiOutlineMinusCircle,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import { updateTask } from "../services/firebase";
import { STATUS_META, getTaskStatus } from "../components/Taskstatus";

const NO_MEMBERS = {};
const relativeDays = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const formatDate = (value, fallback = "Not set") =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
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

const getDueNote = (task, status) => {
  if (!task.dueDate || status === "done") return null;
  const days = dayDiff(task.dueDate);
  return status === "overdue"
    ? `Overdue, ${relativeDays.format(days, "day")}`
    : `Due ${relativeDays.format(days, "day")}`;
};

function PersonRow({ label, person, name, isEmpty = false }) {
  return (
    <div className={`detail-person ${isEmpty ? "is-empty" : ""}`}>
      <span className="detail-avatar">
        {person?.profilePicture ? (
          <img src={person.profilePicture} alt="" />
        ) : (
          <HiMiniUserCircle className="detail-avatar-icon" />
        )}
      </span>
      <div className="detail-person-copy">
        <span>{label}</span>
        <strong>{name}</strong>
      </div>
    </div>
  );
}

function TaskDetailPage() {
  const { taskId } = useParams();
  const task = useSelector((state) =>
    state.tasks.items.find((item) => item.id === taskId),
  );
  const loading = useSelector((state) => state.tasks.loading);
  const user = useSelector((state) => state.auth.user);
  // Household members by uid, filled by a listener in App.
  const membersById = useSelector((state) => state.members?.byId ?? NO_MEMBERS);
  const uid = user?.uid;

  const getPerson = (id) =>
    id ? (membersById[id] ?? (id === uid ? user : null)) : null;

  const personName = (id, fallback) => {
    if (!id) return fallback;
    const name = getPerson(id)?.displayName;
    if (id === uid) return name ? `${name} (you)` : "You";
    return name || "Household member";
  };

  const status = task ? getTaskStatus(task) : "pending";
  const { label, Icon } = STATUS_META[status];
  const isDone = task?.status === "completed";
  const isMine = Boolean(uid) && task?.assignedTo === uid;
  const assigneeName = personName(task?.assignedTo, "Unassigned");
  const dueNote = task ? getDueNote(task, status) : null;

  async function applyUpdate(updates) {
    try {
      await updateTask(task.id, updates);
    } catch {
      // Already logged in the service. The listener keeps the UI correct.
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
        <div className="detail-lock">
          <HiMiniLockClosed className="detail-lock-icon" />
          <span>Sign in to take or complete tasks.</span>
        </div>
      );
    }

    if (isDone) {
      return (
        <div className="detail-actions">
          <div className="detail-lock">
            <HiMiniLockClosed className="detail-lock-icon" />
            <span>
              {isMine
                ? "Completed. You can reopen it if needed."
                : task.assignedTo
                  ? `Completed. Only ${assigneeName} can reopen it.`
                  : "Completed."}
            </span>
          </div>
          {isMine && (
            <button
              type="button"
              className="secondary-button"
              onClick={handleReopen}
            >
              <HiMiniArrowUturnLeft className="detail-action-icon" />
              Reopen task
            </button>
          )}
        </div>
      );
    }

    if (!task.assignedTo) {
      return (
        <div className="detail-actions">
          <button type="button" className="primary-button" onClick={handleTake}>
            <HiMiniUserPlus className="detail-action-icon" />
            Take task
          </button>
        </div>
      );
    }

    if (isMine) {
      return (
        <div className="detail-actions">
          <button type="button" className="primary-button" onClick={handleDone}>
            <HiMiniCheckCircle className="detail-action-icon" />
            Mark as done
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={handleRelease}
          >
            <HiMiniUserMinus className="detail-action-icon" />
            Release task
          </button>
        </div>
      );
    }

    return (
      <div className="detail-lock">
        <HiMiniLockClosed className="detail-lock-icon" />
        <span>Taken by {assigneeName}. Only they can mark it done.</span>
      </div>
    );
  };

  const header = (
    <div className="top-bar">
      <div className="header-nav">
        <Link to="/tasks" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        {task && (
          <div>
            <div className="section-title">Task Details</div>
            <div className="section-subtitle">{task.title}</div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="task-detail-shell">
      {loading ? (
        <div className="loading-shell">
          <div className="skeleton-card short" />
          <div className="skeleton-row" />
          <div className="skeleton-row" />
        </div>
      ) : !task ? (
        <div className="empty-state">Task not found.</div>
      ) : (
        <section
          className="content-panel task-detail-panel"
          data-status={status}
        >
          <div className="task-detail-header">
            <span
              className={`task-status task-status-lg is-${status}`}
              role="img"
              aria-label={label}
              title={label}
            >
              <Icon className="task-status-icon" />
            </span>
            <div className="task-detail-heading">
              <div className="detail-status">{label}</div>
              <h2>{task.title || "Untitled task"}</h2>
            </div>
            <span
              className={`detail-check ${isDone ? "is-done" : ""}`}
              role="img"
              aria-label={isDone ? "Completed" : "Not completed"}
            >
              {isDone ? (
                <HiMiniCheckCircle className="detail-check-icon" />
              ) : (
                <HiOutlineMinusCircle className="detail-check-icon" />
              )}
            </span>
          </div>

          {renderActions()}

          <div className="task-detail-grid">
            <div className="detail-item">
              <span>Due date</span>
              <strong>{formatDate(task.dueDate, "Not set")}</strong>
              {dueNote && <small className="detail-note">{dueNote}</small>}
            </div>
            <div className="detail-item">
              <span>Issue date</span>
              <strong>{formatDate(task.createdAt, "No date")}</strong>
            </div>
            <div className="detail-item">
              <span>Status</span>
              <strong className="detail-status-inline">
                <Icon className="detail-status-inline-icon" />
                {label}
              </strong>
            </div>
          </div>

          <div className="detail-people">
            <PersonRow
              label="Issued by"
              person={getPerson(task.createdBy)}
              name={personName(task.createdBy, "Unknown")}
            />
            <PersonRow
              label="Assigned to"
              person={getPerson(task.assignedTo)}
              name={assigneeName}
              isEmpty={!task.assignedTo}
            />
          </div>

          <div className="detail-block">
            <span className="detail-label">Description</span>
            <p style={{ whiteSpace: "pre-wrap" }}>
              {task.description || "No description"}
            </p>
          </div>

          <div className="detail-block">
            <span className="detail-label">Category</span>
            <div className="task-tag-list">
              <span className="task-tag">{task.category || "No category"}</span>
            </div>
          </div>
        </section>
      )}
    </AppLayout>
  );
}

export default TaskDetailPage;
