import { Alert } from "../../components/Alert.jsx";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  selectAvailableTasks,
  selectMyAssignedTasks,
  selectMyCompletedTasks,
  selectMyOpenTasks,
} from "../../store/tasksSlice.js";
import { AppLayout } from "../../components/AppLayout.jsx";
import { SkeletonScreen } from "../../components/SkeletonScreen.jsx";
import { overviewCards } from "../../data/dummyData.js";
import { CompactTaskRow } from "../../components/CompactTaskRow.jsx";
import { NotificationBell } from "../../components/NotificationBell.jsx";
import { FamilyStatusCard } from "./FamilyStatusCard.jsx";
import { QuickActionsCard } from "./QuickActionsCard.jsx";
// Used by the greeting, which is commented out below.
// import { useHouseholdName } from "../../hooks/useHouseholdName.js";
import { getLocale, useTranslation } from "../../i18n.js";
import { formatMoney } from "../../services/finance/currency.js";
import { METER_TYPES } from "../../services/meters/meterTypes.js";
import { summarize } from "../../services/meters/usage.js";
import {
  lastMonthKeys,
  monthlyTotals,
} from "../../services/finance/summary.js";

const METER_BY_CARD = {
  Electricity: METER_TYPES.electricity,
  Water: METER_TYPES.water,
};

// "+6%" / "-8%", or null when there is no change to compare.
const formatDelta = (percent) =>
  percent == null ? null : `${percent > 0 ? "+" : ""}${percent}%`;

// Inline error with a retry. The tasks and expenses listeners live in App, so
// retrying reloads the page like ErrorScreen does.
function SectionError({ title, message, onRetry }) {
  const { t } = useTranslation();
  return (
    <Alert
      type="error"
      action={
        <button
          type="button"
          className="btn btn-sm btn-error"
          onClick={onRetry}
        >
          {t("Retry")}
        </button>
      }
    >
      <p className="font-semibold">{title}</p>
      <p className="text-sm">{message}</p>
    </Alert>
  );
}

function HomePage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const tasksLoading = useSelector((state) => state.tasks.loading);
  const tasksError = useSelector((state) => state.tasks.error);
  const expensesLoading = useSelector((state) => state.expenses.loading);
  const expensesError = useSelector((state) => state.expenses.error);
  const meterReadings = useSelector((state) => state.meters.items);
  const metersLoading = useSelector((state) => state.meters.loading);
  const metersError = useSelector((state) => state.meters.error);
  const user = useSelector((state) => state.auth.user);
  // const householdName = useHouseholdName(user?.householdId);
  // Without a household nothing loads, so there is nothing to wait for.
  const loading =
    Boolean(user?.householdId) && (tasksLoading || expensesLoading);
  const retry = () => window.location.reload();
  const displayName =
    user?.displayName || user?.email?.split("@")[0] || t("Home member");
  const initials = displayName.charAt(0).toUpperCase();

  // Task rules live in tasksSlice so Home and the tasks page always agree.
  const myAssigned = useSelector(selectMyAssignedTasks);
  const myCompletedCount = useSelector(selectMyCompletedTasks).length;
  const myTasks = useSelector(selectMyOpenTasks).slice(0, 3);
  const availableTasks = useSelector(selectAvailableTasks);

  // The Finance card shows real spending: paid this month vs last month.
  const expenses = useSelector((state) => state.expenses.items);
  // Aqara switches are loaded by App at sign-in.
  const aqara = useSelector((state) => state.aqara);
  const cards = useMemo(() => {
    const totals = monthlyTotals(expenses, "cash");
    const [lastMonth, thisMonth] = lastMonthKeys(2);
    const spent = totals[thisMonth] ?? 0;
    const previous = totals[lastMonth] ?? 0;
    const change = previous
      ? Math.round(((spent - previous) / previous) * 100)
      : null;
    return overviewCards.map((card) => {
      if (card.name === "Finance" && expensesError) {
        return { ...card, value: "—", meta: "Could not load", delta: null };
      }
      if (card.name === "Finance") {
        return {
          ...card,
          value: formatMoney(spent, locale),
          meta: "Paid this month",
          delta: formatDelta(change),
        };
      }
      const meter = METER_BY_CARD[card.name];
      if (meter) {
        if (metersError) {
          return { ...card, value: "—", meta: "Could not load", delta: null };
        }
        if (metersLoading) {
          return { ...card, value: "—", meta: "Loading", delta: null };
        }
        const summary = summarize(
          meterReadings.filter((reading) => reading.meter === meter.id),
          new Date(),
        );
        if (!summary.daysTracked) {
          return { ...card, value: "—", meta: "No readings yet", delta: null };
        }
        const number = new Intl.NumberFormat(locale, {
          maximumFractionDigits: meter.digits,
        });
        return {
          ...card,
          value: `${number.format(summary.dailyAvg)} ${meter.unit}`,
          meta: "Daily average",
          delta: formatDelta(summary.deltaPercent),
        };
      }
      if (card.name === "Smart home") {
        const { switches, status } = aqara;
        if (switches.length) {
          const on = switches.filter((item) => item.on === true && item.online);
          return {
            ...card,
            value: `${on.length.toLocaleString(locale)} / ${switches.length.toLocaleString(locale)}`,
          };
        }
        const meta =
          status === "failed"
            ? "Could not load"
            : status === "succeeded"
              ? "No devices"
              : "Loading";
        return { ...card, value: "—", meta };
      }
      return card;
    });
  }, [
    expenses,
    expensesError,
    aqara,
    meterReadings,
    metersLoading,
    metersError,
    locale,
  ]);

  const header = (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body flex-row items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-lg font-semibold text-primary-readable">
            {user?.profilePicture ? (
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
    <AppLayout header={header}>
      {loading ? (
        <SkeletonScreen />
      ) : (
        <>
          {/* The greeting is hidden for now. To bring it back, also restore
              useHouseholdName above and un-skip its tests.
          <section className="space-y-1 py-5">
            <h1 className="text-3xl font-bold tracking-tight text-base-content">
              {t("Hi, {{name}}", { name: displayName.split(/\s+/)[0] })}
            </h1>
            <p className="text-sm text-base-content/60">
              {householdName
                ? t("{{name}} is calm, affluent, and on track today.", {
                    name: householdName,
                  })
                : t("Your home is calm, affluent, and on track today.")}
            </p>
          </section>
          */}

          <FamilyStatusCard />
          <QuickActionsCard />

          <section className="mt-4">
            {expensesError && (
              <div className="mb-3">
                <SectionError
                  title={t("Could not load your spending")}
                  message={expensesError}
                  onRetry={retry}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {cards.map((card) => {
                const cardContent = (
                  <div
                    key={card.name}
                    className="card border border-base-content/10 bg-base-100 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="card-body gap-1.5 p-3 sm:gap-2 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        {card.delta && (
                          <span className="badge badge-soft badge-primary [--badge-fg:var(--color-primary-readable)]!">
                            {t(card.delta)}
                          </span>
                        )}
                        <span className="ml-auto text-xs text-base-content/60">
                          {t(card.name)}
                        </span>
                      </div>
                      <div className="text-lg font-bold break-words text-base-content sm:text-xl">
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
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-4 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="card-title text-base">{t("My tasks")}</h2>
                  {!tasksError && (
                    <small className="text-sm text-base-content/60">
                      {t("{{completed}} of {{total}} complete", {
                        completed: myCompletedCount.toLocaleString(locale),
                        total: myAssigned.length.toLocaleString(locale),
                      })}
                    </small>
                  )}
                </div>
                <Link
                  to="/tasks"
                  className="inline-flex min-h-11 items-center font-semibold text-primary-readable"
                >
                  {t("View all")}
                </Link>
              </div>

              {tasksError ? (
                <SectionError
                  title={t("Could not load your tasks")}
                  message={tasksError}
                  onRetry={retry}
                />
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    {myTasks.length ? (
                      myTasks.map((task) => (
                        <CompactTaskRow key={task.id} task={task} />
                      ))
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-2 text-center">
                        <p className="text-sm text-base-content/60">
                          {myAssigned.length
                            ? t("All your tasks are done")
                            : t("No tasks assigned to you")}
                        </p>
                        {!myAssigned.length && (
                          <Link
                            to="/tasks"
                            className="btn btn-sm btn-soft btn-primary"
                          >
                            {t("Go to tasks")}
                          </Link>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-base-content/10" />

                  <h3 className="font-semibold text-base-content">
                    {t("Available tasks")}
                  </h3>
                  <div className="flex flex-col gap-2">
                    {availableTasks.length ? (
                      availableTasks
                        .slice(0, 4)
                        .map((task) => (
                          <CompactTaskRow
                            key={task.id}
                            task={task}
                            variant="outlined"
                            chevron={false}
                          />
                        ))
                    ) : (
                      <p className="py-2 text-center text-sm text-base-content/60">
                        {t("Currently no tasks")}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </>
      )}
    </AppLayout>
  );
}

export { HomePage };
