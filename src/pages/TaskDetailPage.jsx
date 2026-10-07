import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import {
  HiArrowLeft,
  HiMiniCheckCircle,
  HiOutlineMinusCircle,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import { updateTask } from "../services/firebase";

const formatDate = (value, fallback = "Not set") =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : fallback;

function TaskDetailPage() {
  const { taskId } = useParams();
  const task = useSelector((state) =>
    state.tasks.items.find((item) => item.id === taskId),
  );
  const loading = useSelector((state) => state.tasks.loading);
  const user = useSelector((state) => state.auth.user);

  const completed = task?.status === "completed";

  const personLabel = (uid, fallback) => {
    if (!uid) return fallback;
    if (uid === user?.uid) return user.displayName || "You";
    return "Household member";
  };

  async function handleToggle() {
    try {
      await updateTask(task.id, {
        status: completed ? "pending" : "completed",
      });
    } catch {
      // Already logged in the service. The listener keeps the UI correct.
    }
  }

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
        <>
          <section className="content-panel task-detail-panel">
            <div className="task-detail-header">
              <div>
                <div className="detail-status">{task.status || "Unknown"}</div>
                <h2>{task.title || "Untitled task"}</h2>
              </div>
              <button
                type="button"
                className="task-toggle task-toggle-detail"
                onClick={handleToggle}
                aria-label={
                  completed ? "Mark task as pending" : "Mark task as complete"
                }
              >
                {completed ? (
                  <HiMiniCheckCircle className="task-check-icon" />
                ) : (
                  <HiOutlineMinusCircle className="task-check-icon" />
                )}
              </button>
            </div>

            <div className="task-detail-grid">
              <div className="detail-item">
                <span>Due date</span>
                <strong>{formatDate(task.dueDate, "Not set")}</strong>
              </div>
              <div className="detail-item">
                <span>Issue date</span>
                <strong>{formatDate(task.createdAt, "No date")}</strong>
              </div>
              <div className="detail-item">
                <span>Status</span>
                <strong>{task.status || "Unknown"}</strong>
              </div>
              <div className="detail-item">
                <span>Issued by</span>
                <strong>{personLabel(task.createdBy, "Unknown")}</strong>
              </div>
              <div className="detail-item">
                <span>Participant</span>
                <strong>{personLabel(task.assignedTo, "Unassigned")}</strong>
              </div>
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
                <span className="task-tag">
                  {task.category || "No category"}
                </span>
              </div>
            </div>
          </section>
        </>
      )}
    </AppLayout>
  );
}

export default TaskDetailPage;