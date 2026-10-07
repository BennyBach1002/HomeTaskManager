import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  HiMiniCheckCircle,
  HiMiniChevronRight,
  HiOutlineBell,
  HiOutlineMinusCircle,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import { overviewCards } from "../data/dummyData";

function HomePage() {
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const tasks = useSelector((state) => state.tasks.items);
  const user = useSelector((state) => state.auth.user);
  console.log(user);
  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "Home member";
  const initials = displayName.charAt(0).toUpperCase();

  const myTasks = useMemo(
    () => tasks.filter((task) => task.status !== "completed").slice(0, 3),
    [tasks],
  );

  const availableTasks = useMemo(
    () => tasks.filter((task) => task.status !== "completed").slice(3),
    [tasks],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 500);
    return () => window.clearTimeout(timer);
  }, []);

  const header = (
    <section className="profile-card">
      <div className="user-block">
        <div className="avatar avatar-lg">
          {user.profilePicture ? (
            <img src={user.profilePicture} alt="Profile" />
          ) : (
            initials
          )}
        </div>
        <div>
          <div className="profile-name">{displayName}</div>
          <div className="profile-subtext">{user?.email || "Signed in"}</div>
        </div>
      </div>
      <button className="icon-button" type="button" aria-label="Notifications">
        <HiOutlineBell className="icon-base" />
      </button>
    </section>
  );

  return (
    <AppLayout header={header} contentClassName="home-screen">
      {loading ? (
        <SkeletonScreen />
      ) : (
        <>
          <section className="welcome-copy">
            <h1>Hi, {displayName.split(/\s+/)[0]}</h1>
            <p>150-152 is calm, affluent, and on track today.</p>
          </section>

          <div className="overview-grid">
            {overviewCards.map((card) => {
              const cardContent = (
                <div key={card.name} className={`stat-card ${card.tone}`}>
                  <div className="stat-head">
                    <span className="stat-badge">{card.delta}</span>
                    <span className="stat-label">{card.name}</span>
                  </div>
                  <div className="stat-value">{card.value}</div>
                  <div className="stat-meta">{card.meta}</div>
                </div>
              );

              if (!card.path) return cardContent;

              return (
                <Link
                  key={card.name}
                  to={card.path}
                  className="overview-card-link"
                >
                  {cardContent}
                </Link>
              );
            })}
          </div>

          <section className="content-panel task-card-panel">
            <div className="panel-header">
              <div>
                <h2>My tasks</h2>
                <small>
                  {tasks.filter((task) => task.status === "completed").length}{" "}
                  of {tasks.length} complete
                </small>
              </div>
              <Link to="/tasks" className="text-link">
                View all
              </Link>
            </div>

            <div className="tasks-list compact-list">
              {myTasks.length ? (
                myTasks.map((task) => (
                  <div
                    key={task.id}
                    className={`task-row task-summary-row ${task.status === "completed" ? "done" : ""}`}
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
                    <span className="task-check">
                      {task.status === "completed" ? (
                        <HiMiniCheckCircle className="task-check-icon" />
                      ) : (
                        <HiOutlineMinusCircle className="task-check-icon" />
                      )}
                    </span>
                    <div className="task-copy">
                      <div className="task-title">{task.name}</div>
                      <div className="task-note">
                        {task.summary || task.description}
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

            <div className="task-divider" />

            <div className="task-subheading">Available tasks</div>
            <div className="tasks-list compact-list available-mini-list">
              {availableTasks.length ? (
                availableTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="task-row available-row task-summary-row"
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
                    <span className="task-check empty-check">
                      <HiMiniCheckCircle className="task-check-icon muted" />
                    </span>
                    <div className="task-copy">
                      <div className="task-title">{task.name}</div>
                      <div className="task-note">
                        {task.summary || task.description}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="empty-state">Currently no tasks</p>
              )}
            </div>
          </section>
        </>
      )}
    </AppLayout>
  );
}

export default HomePage;
