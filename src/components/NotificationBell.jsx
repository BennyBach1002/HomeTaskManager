import { getLocale, useTranslation } from "../i18n.js";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { TablerIcon } from "./TablerIcon";
import { markNotificationRead } from "../services/firebase";
import { getNotificationMessage, getNotificationTitle } from "../services/notifications/notificationText";

function NotificationBell() {
  const { t } = useTranslation();
  const locale = getLocale();
  const [open, setOpen] = useState(false);
  const [actionError, setActionError] = useState("");
  const rootRef = useRef(null);
  const userId = useSelector((state) => state.auth.user?.uid);
  const notifications = useSelector(
    (state) => state.notifications.items,
  );
  const loading = useSelector((state) => state.notifications.loading);
  const loadError = useSelector((state) => state.notifications.error);
  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;
  const recentNotifications = notifications.slice(0, 5);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <button
        className="btn btn-circle btn-text relative size-11"
        type="button"
        aria-label={
          unreadCount
            ? t("Notifications, {{count}} unread", {
                count: unreadCount.toLocaleString(locale),
              })
            : t("Notifications")
        }
        aria-expanded={open}
        aria-controls="home-notifications-menu"
        onClick={() => setOpen((current) => !current)}
      >
        <TablerIcon icon="bell" className="size-5" />
        {unreadCount > 0 && (
          <span
            className="absolute right-2 top-2 size-2.5 rounded-full bg-error"
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <section
          id="home-notifications-menu"
          className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-base-content/10 bg-base-100 shadow-xl"
          aria-label={t("Recent notifications")}
        >
          <div className="flex items-center justify-between border-b border-base-content/10 px-4 py-3">
            <h2 className="font-semibold">{t("Notifications")}</h2>
            {unreadCount > 0 && (
              <span className="text-xs text-base-content/60">
                {t("{{count}} unread", {
                  count: unreadCount.toLocaleString(locale),
                })}
              </span>
            )}
          </div>
          {actionError && (
            <p className="px-4 py-2 text-xs text-error" role="alert">
              {actionError}
            </p>
          )}
          {loadError && (
            <p className="px-4 py-2 text-xs text-error" role="alert">
              {t("Could not load notifications: {{error}}", {
                error: loadError,
              })}
            </p>
          )}
          {loading ? (
            <p className="px-4 py-6 text-center text-sm text-base-content/60" role="status">{t("Loading notifications…")}</p>
          ) : recentNotifications.length ? (
            <ul className="max-h-80 overflow-y-auto">
              {recentNotifications.map((notification) => (
                <li key={notification.id}>
                  <Link
                    to={notification.taskId ? `/tasks/${notification.taskId}` : "/"}
                    className={`flex items-start gap-3 border-b border-base-content/5 px-4 py-3 text-left no-underline transition hover:bg-base-200/70 ${notification.read ? "" : "bg-primary/5"}`}
                    onClick={() => {
                      if (!notification.read && userId) {
                        markNotificationRead(userId, notification.id).catch(
                          (error) => {
                            console.error(
                              "Could not mark notification as read:",
                              error,
                            );
                            setActionError(t("Could not update this notification."));
                          },
                        );
                      }
                      setOpen(false);
                    }}
                  >
                    <TablerIcon
                      icon={notification.icon}
                      className="mt-0.5 size-4 text-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-base-content">
                        {getNotificationTitle(notification, t)}
                      </span>
                      <span className="block truncate text-xs text-base-content/60">
                        {getNotificationMessage(notification)}
                      </span>
                    </span>
                    {!notification.read && (
                      <span
                        className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                        aria-label={t("Unread")}
                      />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : loadError ? null : (
            <p className="px-4 py-6 text-center text-sm text-base-content/60">{t("You’re all caught up.")}</p>
          )}
          <Link
            to="/notifications"
            className="block px-4 py-3 text-center text-sm font-semibold text-primary no-underline hover:bg-base-200/70"
            onClick={() => setOpen(false)}
          >{t("View all notifications")}</Link>
        </section>
      )}
    </div>
  );
}

export { NotificationBell };
