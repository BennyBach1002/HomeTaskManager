import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import TablerIcon from "../components/TablerIcon";

function UtilityHome({ config }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(timer);
  }, [config.title]);

  const header = (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-ghost btn-sm"
          aria-label="Back"
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold text-base-content">
            {config.title}
          </h1>
          <p className="truncate text-sm text-base-content/60">
            {config.summary}
          </p>
        </div>
      </div>
      <button
        className="btn btn-circle btn-ghost btn-sm"
        type="button"
        aria-label={`${config.title} actions`}
      >
        <TablerIcon icon={config.icon} className="size-5" />
      </button>
    </div>
  );

  return (
    <AppLayout header={header}>
      {loading ? (
        <SkeletonScreen />
      ) : (
        <div className="flex flex-col gap-4 pb-4">
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-1 p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <TablerIcon icon={config.icon} className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-3xl font-bold text-base-content">
                    {config.total}{" "}
                    <span className="text-base font-medium text-base-content/60">
                      {config.unit}
                    </span>
                  </div>
                  <p className="text-sm text-base-content/60">
                    {config.lastMonth}
                  </p>
                </div>
                <span className="badge badge-soft badge-success">
                  {config.delta}
                </span>
              </div>
            </div>
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="card-title text-base">Monthly usage</h2>
                <span className="badge badge-soft badge-primary">
                  {config.badge}
                </span>
              </div>
              <p className="text-sm text-base-content/60">{config.range}</p>
              <div
                className="flex h-44 items-end justify-between gap-2 border-b border-base-content/10 px-1"
                role="img"
                aria-label={`${config.title} monthly usage chart`}
              >
                {config.readings.map((item) => (
                  <div
                    key={`${config.title}-${item.month}`}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div
                      className="w-full max-w-8 rounded-t-md bg-primary"
                      style={{ height: `${item.value}%` }}
                    />
                    <span className="text-[0.65rem] text-base-content/60">
                      {item.month}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-base-content/60">
                <span>
                  Average · {config.total} {config.unit}
                </span>
                <span>{config.measurement}</span>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[config.stat1, config.stat2, config.stat3].map((stat) => (
              <div
                key={stat.label}
                className="card bg-base-100 shadow-sm"
              >
                <div className="card-body gap-1 p-4">
                  <span className="text-sm text-base-content/60">
                    {stat.label}
                  </span>
                  <strong className="text-lg text-base-content">
                    {stat.value}
                  </strong>
                  <small className="text-base-content/50">{stat.foot}</small>
                </div>
              </div>
            ))}
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-2 p-4">
              <h2 className="card-title text-base">{config.message}</h2>
              <p className="text-sm leading-relaxed text-base-content/70">
                {config.detail}
              </p>
            </div>
          </section>

          <div className="flex gap-3">
            <button className="btn btn-outline flex-1" type="button">
              <TablerIcon icon="share" className="size-5" />
              Share
            </button>
            <button className="btn btn-primary flex-1" type="button">
              <TablerIcon icon="printer" className="size-5" />
              Print
            </button>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default UtilityHome;
