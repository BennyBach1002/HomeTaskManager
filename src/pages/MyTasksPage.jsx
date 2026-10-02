import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { HiArrowLeft, HiMiniCheckCircle, HiMiniChevronRight, HiOutlineMinusCircle } from 'react-icons/hi2';
import BottomNav from '../components/BottomNav';
import { toggleTaskStatus } from '../store/tasksSlice';

const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

function MyTasksPage() {
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const tasks = useSelector((state) => state.tasks.items);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, []);

  const myTaskList = useMemo(
    () => tasks.filter((task) => task.status !== 'completed'),
    [tasks]
  );

  const availableTaskList = useMemo(
    () => tasks.filter((task) => task.status === 'pending'),
    [tasks]
  );

  const groceryItems = useMemo(
    () => tasks.filter((task) => task.tags.includes('kitchen')).map((task) => task.name),
    [tasks]
  );

  if (loading) {
    return (
      <div className="screen-shell loading-shell">
        <div className="skeleton-header" />
        <div className="skeleton-card short" />
        <div className="skeleton-row" />
        <div className="skeleton-row" />
        <div className="skeleton-bottom" />
      </div>
    );
  }

  return (
    <div className="screen-shell tasks-screen">
      <header className="top-bar">
        <div className="header-nav">
          <Link to="/" className="back-link" aria-label="Back">
            <HiArrowLeft className="icon-base" />
          </Link>
          <div>
            <div className="section-title">My Task</div>
            <div className="section-subtitle">Available tasks</div>
          </div>
        </div>
      </header>

      <section className="content-panel task-page-panel">
        <div className="panel-header compact">
          <div>
            <h2>My tasks</h2>
            <small>{tasks.filter((task) => task.status === 'completed').length} of {tasks.length} complete</small>
          </div>
        </div>

        <div className="progress-bar">
          <span style={{ width: `${(tasks.filter((task) => task.status === 'completed').length / tasks.length) * 100}%` }} />
        </div>

        <div className="tasks-list compact-list">
          {myTaskList.map((task) => (
            <div key={task.id} className={`task-row task-object-row ${task.status === 'completed' ? 'done' : ''}`}>
              <button
                type="button"
                className="task-toggle"
                aria-label={task.status === 'completed' ? `Mark ${task.name} as incomplete` : `Mark ${task.name} as complete`}
                onClick={() => dispatch(toggleTaskStatus(task.id))}
              >
                {task.status === 'completed' ? <HiMiniCheckCircle className="task-check-icon" /> : <HiOutlineMinusCircle className="task-check-icon" />}
              </button>

              <div
                className="task-copy task-object-copy"
                onClick={() => navigate(`/tasks/${task.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    navigate(`/tasks/${task.id}`);
                  }
                }}
              >
                <div className="task-name-row">
                  <div className="task-title">{task.name}</div>
                  <div className="task-date-pill">{formatDate(task.dueDate)}</div>
                </div>

                <div className="task-meta-row">
                  <span>Due: {formatDate(task.dueDate)}</span>
                  <span>Issued: {formatDate(task.issueDate)}</span>
                </div>

                <div className="task-tag-list">
                  {task.tags.map((tag) => (
                    <span key={`${task.id}-${tag}`} className="task-tag">{tag}</span>
                  ))}
                </div>

                <div className="task-summary">{task.description}</div>
              </div>

              <span className="task-arrow"><HiMiniChevronRight className="task-arrow-icon" /></span>
            </div>
          ))}
        </div>
      </section>

      <section className="content-panel task-page-panel">
        <div className="panel-header compact">
          <div>
            <h2>Available tasks</h2>
          </div>
        </div>

        <div className="tasks-list compact-list">
          {availableTaskList.map((task) => (
            <div key={task.id} className="task-row available-row task-object-row">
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
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    navigate(`/tasks/${task.id}`);
                  }
                }}
              >
                <div className="task-name-row">
                  <div className="task-title">{task.name}</div>
                  <div className="task-date-pill">{formatDate(task.dueDate)}</div>
                </div>

                <div className="task-meta-row">
                  <span>Due: {formatDate(task.dueDate)}</span>
                  <span>Issued: {formatDate(task.issueDate)}</span>
                </div>

                <div className="task-tag-list">
                  {task.tags.map((tag) => (
                    <span key={`${task.id}-${tag}`} className="task-tag">{tag}</span>
                  ))}
                </div>
              </div>

              <span className="task-arrow"><HiMiniChevronRight className="task-arrow-icon" /></span>
            </div>
          ))}
        </div>
      </section>

      <section className="content-panel grocery-panel">
        <div className="panel-header compact">
          <div>
            <h2>Grocery list</h2>
          </div>
        </div>
        <div className="grocery-list">
          {groceryItems.map((item) => (
            <div key={item} className="grocery-item">
              <span className="grocery-dot" />
              {item}
            </div>
          ))}
        </div>
      </section>

      <BottomNav />
    </div>
  );
}

export default MyTasksPage;
