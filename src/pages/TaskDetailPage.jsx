import { useSelector, useDispatch } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { HiArrowLeft, HiMiniCheckCircle, HiOutlineMinusCircle } from 'react-icons/hi2';
import AppLayout from '../components/AppLayout';
import { toggleTaskStatus } from '../store/tasksSlice';

function TaskDetailPage() {
  const { taskId } = useParams();
  const dispatch = useDispatch();
  const task = useSelector((state) =>
    state.tasks.items.find((item) => item.id === taskId)
  );

  const completed = task?.status === 'completed';
  const header = (
    <div className="top-bar">
      <div className="header-nav">
        <Link to="/tasks" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        {task && <div>
          <div className="section-title">Task Details</div>
          <div className="section-subtitle">{task.name}</div>
        </div>}
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="task-detail-shell">
      {!task ? <div className="empty-state">Task not found.</div> : <>
      <section className="content-panel task-detail-panel">
        <div className="task-detail-header">
          <div>
            <div className="detail-status">{task.status}</div>
            <h2>{task.name}</h2>
          </div>
          <button
            type="button"
            className="task-toggle task-toggle-detail"
            onClick={() => dispatch(toggleTaskStatus(task.id))}
            aria-label={completed ? 'Mark task as pending' : 'Mark task as complete'}
          >
            {completed ? <HiMiniCheckCircle className="task-check-icon" /> : <HiOutlineMinusCircle className="task-check-icon" />}
          </button>
        </div>

        <div className="task-detail-grid">
          <div className="detail-item">
            <span>Due date</span>
            <strong>{task.dueDate || "Not set"}</strong>
          </div>
          <div className="detail-item">
            <span>Issue date</span>
            <strong>{task.issueDate}</strong>
          </div>
          <div className="detail-item">
            <span>Status</span>
            <strong>{task.status}</strong>
          </div>
          <div className="detail-item">
            <span>Issued by</span>
            <strong>{task.issuedBy}</strong>
          </div>
          <div className="detail-item">
            <span>Participant</span>
            <strong>{task.assignee}</strong>
          </div>
        </div>

        <div className="detail-block">
          <span className="detail-label">Description</span>
          <p>{task.description}</p>
        </div>

        <div className="detail-block">
          <span className="detail-label">Tags</span>
          <div className="task-tag-list">
          {task.tags?.length ? (
            task.tags.map((tag) => (
              <span key={`${task.id}-${tag}`} className="task-tag">{tag}</span>
            ))
          ) : (
            <span className="task-tag">{task.category}</span>
          )}
          </div>
        </div>
      </section>
      </>}
    </AppLayout>
  );
}

export default TaskDetailPage;
