import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  HiArrowLeft,
  HiMiniCheckCircle,
  HiMiniChevronRight,
  HiOutlineMinusCircle,
  HiPlus,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import FormDialog from "../components/FormDialog";
import { addTask, toggleTaskStatus } from "../store/tasksSlice";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "No date";

const createItemId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `task-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function MyTasksPage() {
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const tasks = useSelector((state) => state.tasks.items);
  const user = useSelector((state) => state.auth.user);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, []);

  const myTaskList = useMemo(
    () => tasks.filter((task) => task.status !== "completed"),
    [tasks],
  );

  const availableTaskList = useMemo(
    () => tasks.filter((task) => task.status === "pending"),
    [tasks],
  );

  const groceryItems = useMemo(
    () =>
      tasks
        .filter((task) => task.tags?.some((tag) => tag.toLowerCase() === "kitchen"))
        .map((task) => task.name),
    [tasks],
  );

  const completedCount = tasks.filter(
    (task) => task.status === "completed",
  ).length;

  function handleAddTask(event) {
    event.preventDefault();
    const now = new Date();
    const currentDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const taskTitle = title.trim();
    const taskDescription = description.trim();
    const taskCategory = category.trim();

    dispatch(
      addTask({
        id: createItemId(),
        name: taskTitle,
        description: taskDescription,
        summary: taskDescription,
        category: taskCategory,
        tags: [taskCategory],
        dueDate: "",
        issueDate: currentDate,
        status: "pending",
        checked: false,
        issuedBy: user?.displayName || user?.email || "Household member",
        assignee: user?.displayName || user?.email || "Unassigned",
        owner: user?.displayName || "Home member",
      }),
    );
    setTitle("");
    setDescription("");
    setCategory("");
    setIsFormOpen(false);
  }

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
                  {completedCount} of {tasks.length} complete
                </small>
              </div>
            </div>

            <div className="progress-bar">
              <span
                style={{
                  width: `${tasks.length ? (completedCount / tasks.length) * 100 : 0}%`,
                }}
              />
            </div>

            <div className="tasks-list compact-list">
              {myTaskList.length ? (
                myTaskList.map((task) => (
                  <div
                    key={task.id}
                    className={`task-row task-object-row ${task.status === "completed" ? "done" : ""}`}
                  >
                    <button
                      type="button"
                      className="task-toggle"
                      aria-label={
                        task.status === "completed"
                          ? `Mark ${task.name} as incomplete`
                          : `Mark ${task.name} as complete`
                      }
                      onClick={() => dispatch(toggleTaskStatus(task.id))}
                    >
                      {task.status === "completed" ? (
                        <HiMiniCheckCircle className="task-check-icon" />
                      ) : (
                        <HiOutlineMinusCircle className="task-check-icon" />
                      )}
                    </button>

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
                        <div className="task-title">{task.name}</div>
                        <div className="task-date-pill">
                          {formatDate(task.dueDate)}
                        </div>
                      </div>
                      <div className="task-meta-row">
                        <span>Due: {formatDate(task.dueDate)}</span>
                        <span>Issued: {formatDate(task.issueDate)}</span>
                      </div>
                      <div className="task-tag-list">
                        {task.tags?.map((tag) => (
                          <span key={`${task.id}-${tag}`} className="task-tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <div className="task-summary">{task.description}</div>
                    </div>
                    <span className="task-arrow">
                      <HiMiniChevronRight className="task-arrow-icon" />
                    </span>
                  </div>
                ))
              ) : (
                <p className="empty-state">Currently no tasks</p>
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
                availableTaskList.map((task) => (
                  <div
                    key={task.id}
                    className="task-row available-row task-object-row"
                  >
                    <button
                      type="button"
                      className="task-toggle"
                      aria-label={`Mark ${task.name} as complete`}
                      onClick={() => dispatch(toggleTaskStatus(task.id))}
                    >
                      <HiOutlineMinusCircle className="task-check-icon" />
                    </button>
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
                        <div className="task-title">{task.name}</div>
                        <div className="task-date-pill">
                          {formatDate(task.dueDate)}
                        </div>
                      </div>
                      <div className="task-meta-row">
                        <span>Due: {formatDate(task.dueDate)}</span>
                        <span>Issued: {formatDate(task.issueDate)}</span>
                      </div>
                      <div className="task-tag-list">
                        {task.tags?.map((tag) => (
                          <span key={`${task.id}-${tag}`} className="task-tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span className="task-arrow">
                      <HiMiniChevronRight className="task-arrow-icon" />
                    </span>
                  </div>
                ))
              ) : (
                <p className="empty-state">Currently no tasks</p>
              )}
            </div>
          </section>

          <section className="content-panel grocery-panel">
            <div className="panel-header compact">
              <div>
                <h2>Grocery list</h2>
              </div>
            </div>
            <div className="grocery-list">
              {groceryItems.length ? (
                groceryItems.map((item) => (
                  <div key={item} className="grocery-item">
                    <span className="grocery-dot" />
                    {item}
                  </div>
                ))
              ) : (
                <p className="empty-state">Currently no tasks</p>
              )}
            </div>
          </section>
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
              <input
                type="text"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                maxLength={60}
                required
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
