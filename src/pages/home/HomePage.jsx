import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AppLayout from "../../components/AppLayout.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import { overviewCards } from "../../data/dummyData.js";
import { STATUS_META, getTaskStatus } from "../../components/Taskstatus.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import NotificationBell from "../../components/NotificationBell.jsx";
import { AiLogsSection } from "./AiLogsSection.jsx";
import { getLocale, useTranslation } from "../../i18n.js";
import { formatMoney } from "../../services/finance/currency.js";
import { countDevicesOn } from "../../services/smarthome/devices.js";
import {
  lastMonthKeys,
  monthlyTotals,
} from "../../services/finance/summary.js";

// Small status icon (Done / Overdue / Taken / Pending) for the compact rows.
function TaskStatusIcon({ task }) {
  const { t } = useTranslation();
  const status = getTaskStatus(task);
  const { Icon } = STATUS_META[status];
  const label = t(STATUS_META[status].label);
  const statusBadge = {
    done: "badge-success",
    overdue: "badge-error",
    taken: "badge-info",
    pending: "badge-neutral",
  }[status];

  return (
    <span
      className={`badge badge-soft ${statusBadge} size-6 shrink-0 rounded-md p-0`}
      role="img"
      aria-label={label}
      title={label}
    >
      <Icon className="size-4" />
    </span>
  );
}

function HomePage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const tasks = useSelector((state) => state.tasks.items);
  const user = useSelector((state) => state.auth.user);
  // console.log(user);
  const displayName =
    user?.displayName || user?.email?.split("@")[0] || t("Home member");
  const initials = displayName.charAt(0).toUpperCase();
  const uid = user?.uid;

  // Every task assigned to me, any status (used for the progress text).
  const myAssigned = useMemo(
    () => (uid ? tasks.filter((task) => task.assignedTo === uid) : []),
    [tasks, uid],
  );

  const myCompletedCount = myAssigned.filter(
    (task) => task.status === "completed",
  ).length;

  // Open tasks assigned to me. Same rule as "My tasks" on the tasks page.
  const myTasks = useMemo(
    () => myAssigned.filter((task) => task.status !== "completed").slice(0, 3),
    [myAssigned],
  );

  // Pending tasks nobody has taken. Same rule as "Available tasks" on the tasks page.
  const availableTasks = useMemo(
    () => tasks.filter((task) => task.status === "pending" && !task.assignedTo),
    [tasks],
  );

  // The Finance card shows real spending: paid this month vs last month.
  const expenses = useSelector((state) => state.expenses.items);
  const smartDevices = useSelector((state) => state.smartHome.devices);
  const cards = useMemo(() => {
    const totals = monthlyTotals(expenses, "cash");
    const [lastMonth, thisMonth] = lastMonthKeys(2);
    const spent = totals[thisMonth] ?? 0;
    const previous = totals[lastMonth] ?? 0;
    const change = previous
      ? Math.round(((spent - previous) / previous) * 100)
      : null;
    return overviewCards.map((card) => {
      if (card.name === "Finance") {
        return {
          ...card,
          value: formatMoney(spent, locale),
          meta: "Paid this month",
          delta: change == null ? "—" : `${change > 0 ? "+" : ""}${change}%`,
        };
      }
      if (card.name === "Smart home") {
        return {
          ...card,
          value: `${countDevicesOn(smartDevices).toLocaleString(locale)} / ${smartDevices.length.toLocaleString(locale)}`,
        };
      }
      return card;
    });
  }, [expenses, smartDevices, locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 500);
    return () => window.clearTimeout(timer);
  }, []);

  const header = (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body flex-row items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-lg font-semibold text-primary">
            {user.profilePicture ? (
              <img
                className="size-full object-cover"
                src={user.profilePicture}
                alt={t("Profile")}
              />
            ) : (
              initials
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold text-base-content">
              {displayName}
            </div>
            <div className="truncate text-sm text-base-content/60">
              {user?.email || t("Signed in")}
            </div>
          </div>
        </div>
        <NotificationBell />
      </div>
    </section>
  );

  return (
    <AppLayout header={header} contentClassName="home-screen">
      {loading ? (
        <SkeletonScreen />
      ) : (
        <>
          <section className="space-y-1 py-5">
            <h1 className="text-3xl font-bold tracking-tight text-base-content">
              {" "}
              {t("Hi, {{name}}", { name: displayName.split(/\s+/)[0] })}
            </h1>
            <p className="text-sm text-base-content/60">
              {t("150-152 is calm, affluent, and on track today.")}
            </p>
          </section>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => {
              const cardContent = (
                <div
                  key={card.name}
                  className="card border border-base-content/10 bg-base-100 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="card-body gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-soft badge-primary">
                        {t(card.delta)}
                      </span>
                      <span className="text-xs text-base-content/60">
                        {t(card.name)}
                      </span>
                    </div>
                    <div className="text-xl font-bold text-base-content">
                      {card.value}
                    </div>
                    <div className="text-xs text-base-content/60">
                      {t(card.meta)}
                    </div>
                  </div>
                </div>
              );

              if (!card.path) return cardContent;

              return (
                <Link key={card.name} to={card.path} className="block">
                  {cardContent}
                </Link>
              );
            })}
          </div>

          <section className="card mt-4 bg-base-100 shadow-sm">
            <div className="card-body gap-4 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="card-title text-base">{t("My tasks")}</h2>
                  <small className="text-sm text-base-content/60">
                    {t("{{completed}} of {{total}} complete", {
                      completed: myCompletedCount.toLocaleString(locale),
                      total: myAssigned.length.toLocaleString(locale),
                    })}
                  </small>
                </div>
                <Link to="/tasks" className="font-semibold text-primary">
                  {t("View all")}
                </Link>
              </div>

              <div className="flex flex-col gap-2">
                {myTasks.length ? (
                  myTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl bg-base-200/60 p-3 transition hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-primary"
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
                      <TaskStatusIcon task={task} />
                      <div className="min-w-0 flex-1 truncate font-medium text-base-content">
                        {task.title}
                      </div>
                      <span className="shrink-0 text-base-content/50">
                        <TablerIcon icon="chevron-right" className="size-5" />
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-2 text-center text-sm text-base-content/60">
                    {myAssigned.length
                      ? t("All your tasks are done")
                      : t("No tasks assigned to you")}
                  </p>
                )}
              </div>

              <div className="border-t border-base-content/10" />

              <h3 className="font-semibold text-base-content">
                {t("Available tasks")}
              </h3>
              <div className="flex flex-col gap-2">
                {availableTasks.length ? (
                  availableTasks.slice(0, 4).map((task) => (
                    <div
                      key={task.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-base-content/10 p-3 transition hover:bg-base-200/60 focus-visible:outline-2 focus-visible:outline-primary"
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
                      <TaskStatusIcon task={task} />
                      <div className="min-w-0 flex-1 truncate font-medium text-base-content">
                        {task.title}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-2 text-center text-sm text-base-content/60">
                    {t("Currently no tasks")}
                  </p>
                )}
              </div>
            </div>
          </section>

          <AiLogsSection userId={uid} />
        </>
      )}
    </AppLayout>
  );
}

export default HomePage;
