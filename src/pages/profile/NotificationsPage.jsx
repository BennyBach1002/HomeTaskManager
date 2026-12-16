import { getLocale, useTranslation } from "../../i18n.js";
import { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { AppLayout } from "../../components/AppLayout.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { ErrorScreen } from "../../components/ErrorScreen.jsx";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/firebase/index.js";
import { getNotificationMessage, getNotificationTitle } from "../../services/notifications/notificationText.js";

function NotificationsPage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const uid = useSelector((state) => state.auth.user?.uid);
  const notifications = useSelector((state) => state.notifications.items);
  const loading = useSelector((state) => state.notifications.loading);
  const loadError = useSelector((state) => state.notifications.error);
  const [actionError, setActionError] = useState("");
  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;

  if (!loading && loadError) {
    return (
      <ErrorScreen
        message={t("Could not load notifications: {{error}}", {
          error: loadError,
        })}
      />
    );
  }

  const handleMarkAllRead = async () => {
    setActionError("");
    try {
      await markAllNotificationsRead(uid, notifications);
    } catch (error) {
      console.error("Could not mark notifications as read:", error);
      setActionError(t("Could not update notifications. Please try again."));
    }
  };

  const handleMarkRead = (notificationId) => {
    if (!uid) return;
    markNotificationRead(uid, notificationId).catch((error) => {
      console.error("Could not mark notification as read:", error);
      setActionError(t("Could not update this notification."));
    });
  };

  const header = (
    <div className="flex items-center gap-3 py-2">
      <Link
        to="/"
        className="btn btn-circle btn-text btn-sm"
        aria-label={t("Back to home")}
      >
        <TablerIcon icon="arrow-left" className="size-5" />
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-base-content">{t("Notifications")}</h1>
        <p className="text-sm text-base-content/60">{t("Updates about household tasks")}</p>
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="notifications-screen">
      <section className="card bg-base-100 shadow-sm">
        <div className="card-body gap-0 p-0">
          <div className="flex items-center justify-between gap-3 border-b border-base-content/10 p-4">
            <div>
              <h2 className="font-semibold">{t("Task updates")}</h2>
              <p className="text-sm text-base-content/60">
                {unreadCount
                  ? t("{{count}} unread", {
                      count: unreadCount.toLocaleString(locale),
                    })
                  : t("You’re all caught up")}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-text btn-sm text-primary"
                onClick={handleMarkAllRead}
              >{t("Mark all read")}</button>
            )}
          </div>
          {actionError && (
            <p className="px-4 pt-3 text-sm text-error" role="alert">
              {actionError}
            </p>
          )}
          {loading ? (
            <p className="p-6 text-center text-sm text-base-content/60" role="status">{t("Loading notifications…")}</p>
          ) : notifications.length ? (
            <ul>
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <Link
                    to={notification.taskId ? `/tasks/${notification.taskId}` : "/"}
                    className={`flex items-start gap-3 border-b border-base-content/5 p-4 text-left no-underline transition hover:bg-base-200/60 ${notification.read ? "" : "bg-primary/5"}`}
                    onClick={() => {
                      if (!notification.read) {
                        handleMarkRead(notification.id);
                      }
                    }}
                  >
                    <TablerIcon
                      icon={notification.icon}
                      className="mt-0.5 size-5 text-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-base-content">
                        {getNotificationTitle(notification, t)}
                      </span>
                      <span className="block text-sm text-base-content/60">
                        {getNotificationMessage(notification)}
                      </span>
                    </span>
                    {!notification.read && (
                      <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : loadError ? null : (
            <p className="p-6 text-center text-sm text-base-content/60">{t("No task notifications yet.")}</p>
          )}
        </div>
      </section>
    </AppLayout>
  );
}

export { NotificationsPage };
