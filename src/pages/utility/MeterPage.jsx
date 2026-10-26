import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getLocale, useTranslation } from "../../i18n.js";
import AppLayout from "../../components/AppLayout";
import SkeletonScreen from "../../components/SkeletonScreen";
import TablerIcon from "../../components/TablerIcon";
import { METER_TYPES } from "../../services/meters/meterTypes";
import { buildDaily, buildMonthly, summarize } from "../../services/meters/usage";

const CHART_HEIGHT = 144;

function Chart({ bars, label, formatValue, emptyLabel }) {
  const max = Math.max(...bars.map((bar) => bar.value ?? 0), 1);
  return (
    <div
      className="flex items-end justify-between gap-1 border-b border-base-content/10 px-1"
      style={{ height: CHART_HEIGHT + 22 }}
      role="img"
      aria-label={label}
    >
      {bars.map((bar) => (
        <div
          key={bar.key}
          className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
          title={bar.value == null ? emptyLabel : `${bar.caption}: ${formatValue(bar.value)}`}
        >
          <div
            className={`w-full max-w-7 rounded-t-md ${
              bar.value == null
                ? "border border-dashed border-base-content/20"
                : bar.current
                  ? "bg-primary"
                  : "bg-primary/40"
            }`}
            style={{
              height: bar.value == null ? 4 : Math.max((bar.value / max) * CHART_HEIGHT, 4),
            }}
          />
          <span
            className={`text-[0.65rem] ${bar.current ? "font-semibold text-base-content" : "text-base-content/60"}`}
          >
            {bar.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MeterPage({ meter }) {
  const { t } = useTranslation();
  const locale = getLocale();
  const config = METER_TYPES[meter];
  const title = t(config.title);

  const allReadings = useSelector((state) => state.meters.items);
  const loading = useSelector((state) => state.meters.loading);
  const error = useSelector((state) => state.meters.error);
  const [view, setView] = useState("monthly");

  const readings = useMemo(
    () => allReadings.filter((reading) => reading.meter === meter),
    [allReadings, meter],
  );

  const number = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: config.digits }),
    [locale, config.digits],
  );
  const formatValue = (value) => `${number.format(value)} ${config.unit}`;

  const summary = useMemo(() => summarize(readings, new Date()), [readings]);

  const monthBars = useMemo(() => {
    const monthName = new Intl.DateTimeFormat(locale, { month: "short" });
    const monthLong = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
    return buildMonthly(readings, new Date()).map((month, index, all) => ({
      key: month.key,
      value: month.hasData ? month.total : null,
      label: monthName.format(month.date),
      caption: monthLong.format(month.date),
      current: index === all.length - 1,
    }));
  }, [readings, locale]);

  const dayBars = useMemo(() => {
    const dayNumber = new Intl.DateTimeFormat(locale, { day: "numeric" });
    const dayLong = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    return buildDaily(readings, new Date()).map((day, index, all) => ({
      key: day.key,
      value: day.value,
      label: dayNumber.format(day.date),
      caption: dayLong.format(day.date),
      current: index === all.length - 1,
    }));
  }, [readings, locale]);

  const lastSeenText = useMemo(() => {
    if (!summary.lastSeen) return t("No reading yet");
    const hours = summary.hoursSince;
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    return t("Updated {{time}}", {
      time:
        hours < 48
          ? relative.format(-Math.max(hours, 0), "hour")
          : relative.format(-Math.round(hours / 24), "day"),
    });
  }, [summary.lastSeen, summary.hoursSince, locale, t]);

  const deltaText = () => {
    if (summary.deltaPercent == null) return t("Not enough data to compare yet");
    if (summary.deltaPercent === 0) return t("Same daily use as last month");
    return summary.deltaPercent < 0
      ? t("{{percent}}% less per day than last month", { percent: Math.abs(summary.deltaPercent) })
      : t("{{percent}}% more per day than last month", { percent: summary.deltaPercent });
  };

  const header = (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link to="/" className="btn btn-circle btn-ghost btn-sm" aria-label={t("Back")}>
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold text-base-content">{title}</h1>
          <p className="truncate text-sm text-base-content/60">
            {loading || error || !readings.length ? t("Cloud meter") : lastSeenText}
          </p>
        </div>
      </div>
      {!loading && !error && readings.length > 0 && (
        <span className={`badge badge-soft ${summary.online ? "badge-success" : "badge-warning"}`}>
          <span className={`size-1.5 rounded-full ${summary.online ? "bg-success" : "bg-warning"}`} />
          {summary.online ? t("Online") : t("Offline")}
        </span>
      )}
    </div>
  );

  let body;
  if (loading) {
    body = <SkeletonScreen />;
  } else if (error) {
    body = (
      <section className="card mt-3 border border-error/20 bg-base-100 shadow-sm">
        <div className="card-body items-center gap-3 p-6 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-error/10 text-error">
            <TablerIcon icon="alert-circle" className="size-7" />
          </span>
          <h2 className="text-base font-semibold text-base-content">
            {t("Could not load meter data")}
          </h2>
          <p className="max-w-sm break-words text-sm text-base-content/70 [overflow-wrap:anywhere]" role="alert">
            {error}
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>
            {t("Refresh")}
          </button>
        </div>
      </section>
    );
  } else if (!readings.length) {
    body = (
      <section className="card mt-3 bg-base-100 shadow-sm">
        <div className="card-body items-center gap-3 p-6 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <TablerIcon icon={config.icon} className="size-7" />
          </span>
          <h2 className="text-base font-semibold text-base-content">{t("No meter data yet")}</h2>
          <p className="max-w-sm text-sm text-base-content/70">
            {t(
              "Usage shows up here once your {{meter}} meter sends its first daily reading to the cloud.",
              { meter: title.toLowerCase() },
            )}
          </p>
          <Link to="/smart-home" className="btn btn-primary btn-sm">
            <TablerIcon icon="router" className="size-4" />
            {t("Open Smart home")}
          </Link>
        </div>
      </section>
    );
  } else {
    const stats = [
      { label: t("Daily average"), value: formatValue(summary.dailyAvg), icon: "chart-line" },
      {
        label: t("Peak day"),
        value: summary.peak ? formatValue(summary.peak.value) : "—",
        foot: summary.peak
          ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
              new Date(`${summary.peak.date}T00:00:00`),
            )
          : null,
        icon: "arrow-big-up-lines",
      },
      {
        label: t("Days tracked"),
        value: number.format(summary.daysTracked),
        foot: t("This month"),
        icon: "calendar-check",
      },
    ];
    const bars = view === "monthly" ? monthBars : dayBars;
    const trendClass =
      summary.deltaPercent == null || summary.deltaPercent === 0
        ? "badge-neutral"
        : summary.deltaPercent < 0
          ? "badge-success"
          : "badge-error";

    body = (
      <div className="flex flex-col gap-4 pb-4">
        <section className="card bg-base-100 shadow-sm">
          <div className="card-body gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <TablerIcon icon={config.icon} className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-base-content/60">{t("Used this month")}</p>
                <div className="text-3xl font-bold text-base-content">
                  {number.format(summary.monthTotal)}{" "}
                  <span className="text-base font-medium text-base-content/60">{config.unit}</span>
                </div>
              </div>
            </div>
            <span className={`badge badge-soft ${trendClass} h-auto self-start py-1 whitespace-normal`}>
              {deltaText()}
            </span>
          </div>
        </section>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title text-base">{t("Usage")}</h2>
              <div className="join" role="tablist">
                {["monthly", "daily"].map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={view === id}
                    className={`btn btn-sm join-item ${view === id ? "btn-primary" : "btn-soft"}`}
                    onClick={() => setView(id)}
                  >
                    {id === "monthly" ? t("12 months") : t("14 days")}
                  </button>
                ))}
              </div>
            </div>
            <Chart
              bars={bars}
              label={t("{{title}} usage chart", { title })}
              formatValue={formatValue}
              emptyLabel={t("No reading")}
            />
            <p className="text-xs text-base-content/60">
              {t("Measured in {{unit}}", { unit: config.unit })}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="card bg-base-100 shadow-sm">
              <div className="card-body gap-1 p-4">
                <span className="flex items-center gap-1.5 text-sm text-base-content/60">
                  <TablerIcon icon={stat.icon} className="size-4" />
                  {stat.label}
                </span>
                <strong className="text-lg text-base-content">{stat.value}</strong>
                {stat.foot && <small className="text-base-content/50">{stat.foot}</small>}
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return <AppLayout header={header}>{body}</AppLayout>;
}
