import { Alert } from "../../components/Alert.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { getLocale, useTranslation } from "../../i18n.js";
import { observeAiLogs } from "../../services/firebase/aiLogs.js";

const LOG_META = {
  chat: { icon: "sparkles", badge: "badge-info", label: "home.aiLogs.typeChat" },
  error: {
    icon: "alert-circle",
    badge: "badge-error",
    label: "home.aiLogs.typeError",
  },
};

export function AiLogsSection({ userId }) {
  const { t } = useTranslation();
  const locale = getLocale();
  const [{ items, loading, error }, setLogs] = useState({
    items: [],
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return undefined;
    const fail = (err) =>
      setLogs((current) => ({
        ...current,
        loading: false,
        error: err?.message || String(err),
      }));
    try {
      return observeAiLogs(
        userId,
        (logs) => setLogs({ items: logs, loading: false, error: null }),
        fail,
      );
    } catch (err) {
      fail(err);
      return undefined;
    }
  }, [userId, attempt]);

  const retry = () => {
    setLogs((current) => ({ ...current, loading: true, error: null }));
    setAttempt((count) => count + 1);
  };

  let body;
  if (loading) {
    body = (
      <div
        className="flex flex-col gap-2"
        role="status"
        aria-label={t("Loading")}
        aria-busy="true"
      >
        <div className="skeleton skeleton-animated h-14 w-full rounded-xl" />
        <div className="skeleton skeleton-animated h-14 w-4/5 rounded-xl" />
      </div>
    );
  } else if (error) {
    body = (
      <Alert
        type="error"
        action={
          <button
            type="button"
            className="btn btn-sm btn-error"
            onClick={retry}
          >
            {t("home.aiLogs.retry")}
          </button>
        }
      >
        <p className="font-semibold">{t("home.aiLogs.errorTitle")}</p>
        <p className="text-sm">{error}</p>
      </Alert>
    );
  } else if (!items.length) {
    body = (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <TablerIcon icon="sparkles" className="size-8 text-base-content/40" />
        <p className="font-medium text-base-content">
          {t("home.aiLogs.emptyTitle")}
        </p>
        <p className="text-sm text-base-content/60">
          {t("home.aiLogs.emptyBody")}
        </p>
        <Link to="/chat" className="btn btn-sm btn-primary mt-1">
          {t("home.aiLogs.openChat")}
        </Link>
      </div>
    );
  } else {
    body = (
      <ul className="flex flex-col gap-2">
        {items.slice(0, 5).map((log) => {
          const meta = LOG_META[log.type] ?? LOG_META.chat;
          return (
            <li
              key={log.id}
              className="flex items-start gap-3 rounded-xl bg-base-200/60 p-3"
            >
              <span
                className={`badge badge-soft ${meta.badge} size-6 shrink-0 rounded-md p-0`}
                role="img"
                aria-label={t(meta.label)}
                title={t(meta.label)}
              >
                <TablerIcon icon={meta.icon} className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm break-words text-base-content">
                  {log.message}
                </p>
                <div className="text-xs text-base-content/60">
                  {t(meta.label)}
                  {log.createdAt
                    ? ` · ${new Date(log.createdAt).toLocaleString(locale)}`
                    : ""}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className="card mt-4 bg-base-100 shadow-sm">
      <div className="card-body gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="card-title text-base">{t("home.aiLogs.title")}</h2>
            <small className="text-sm text-base-content/60">
              {t("home.aiLogs.subtitle")}
            </small>
          </div>
          <Link
            to="/chat"
            className="inline-flex min-h-11 shrink-0 items-center font-semibold whitespace-nowrap text-primary-readable"
          >
            {t("home.aiLogs.openChatShort")}
          </Link>
        </div>
        {body}
      </div>
    </section>
  );
}
