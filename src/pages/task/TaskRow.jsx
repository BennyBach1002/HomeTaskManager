import { useTranslation } from "../../i18n.js";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { STATUS_META, getTaskStatus } from "../../components/TaskStatus.jsx";
import { getLocale } from "../../i18n.js";
import { formatDate } from "../../services/finance/dates.js";

// One full-size task row. `assignee` is the member who took the task, if any.
export function TaskRow({
  task,
  assignee,
  available = false,
  showSummary = true,
  onToggleAssign,
}) {
  const { t } = useTranslation();
  const locale = getLocale();
  const navigate = useNavigate();
  const uid = useSelector((state) => state.auth.user?.uid);

  const isMine = Boolean(uid) && task.assignedTo === uid;
  const takenByOther = Boolean(task.assignedTo) && task.assignedTo !== uid;
  const isDone = task.status === "completed";
  const status = getTaskStatus(task);
  const { Icon } = STATUS_META[status];
  const label = t(STATUS_META[status].label);

  const photo = assignee?.profilePicture || null;
  const assigneeName = assignee?.displayName || t("Assigned member");
  const statusTitle =
    status === "taken" && assignee?.displayName
      ? t("Taken by {{name}}", { name: assignee.displayName })
      : label;

  // Taken: the assignee photo replaces the status icon (icon is the fallback).
  const photoReplacesIcon = status === "taken" && Boolean(photo);
  // Done or Overdue with an assignee: photo (or user icon) sits below the status icon.
  const showAssigneeBelow =
    Boolean(task.assignedTo) && (status === "done" || status === "overdue");

  // When the tickbox cannot be used, show a lock with the reason instead.
  const lockReason = isDone
    ? "done"
    : takenByOther
      ? "taken"
      : !uid
        ? "signed-out"
        : null;
  const lockLabel = isDone
    ? t("Completed, can't be changed")
    : takenByOther
      ? t("Taken by {{name}}", { name: assigneeName })
      : t("Sign in to take tasks");

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-3 transition-colors ${available ? "border-base-content/10 bg-base-100" : "border-transparent bg-base-200/60"} ${isDone ? "opacity-60" : ""}`}
    >
      <div className="flex shrink-0 flex-col items-center gap-2">
        <span
          className={`badge badge-soft ${STATUS_META[status].badge} size-8 overflow-hidden rounded-xl p-0`}
          role="img"
          aria-label={statusTitle}
          title={statusTitle}
        >
          {photoReplacesIcon ? (
            <img className="size-full object-cover" src={photo} alt="" />
          ) : (
            <Icon className="size-5" />
          )}
        </span>

        {showAssigneeBelow && (
          <span
            className="flex size-6 items-center justify-center overflow-hidden rounded-full text-base-content/50"
            title={assigneeName}
          >
            {photo ? (
              <img
                className="size-full object-cover"
                src={photo}
                alt={assigneeName}
              />
            ) : (
              <TablerIcon
                icon="user-circle"
                className="size-full"
                role="img"
                aria-label={assigneeName}
              />
            )}
          </span>
        )}
      </div>

      <div
        className="min-w-0 flex-1 cursor-pointer space-y-2"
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
        <div className="flex items-start justify-between gap-2">
          <div className="break-words font-semibold text-base-content">
            {task.title}
          </div>
          <span className="badge badge-soft badge-primary shrink-0">
            {formatDate(task.dueDate, locale, { fallback: t("No date") })}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-base-content/60">
          <span>
            {t("Due:")} {formatDate(task.dueDate, locale, { fallback: t("No date") })}
          </span>
          <span>
            {t("Issued:")} {formatDate(task.createdAt, locale, { fallback: t("No date") })}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {task.category && (
            <span className="badge badge-outline badge-sm">
              {task.category}
            </span>
          )}
        </div>
        {showSummary && (
          <div className="line-clamp-3 text-sm text-base-content/70">
            {task.description}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-center gap-3 pt-1">
        <span className="text-base-content/40">
          <TablerIcon icon="chevron-right" className="size-5" />
        </span>
        {lockReason ? (
          <span
            className="text-base-content/40"
            role="img"
            aria-label={lockLabel}
            title={lockLabel}
          >
            <TablerIcon icon="lock" className="size-4" />
          </span>
        ) : (
          <input
            type="checkbox"
            className="checkbox checkbox-primary checkbox-sm"
            checked={isMine}
            onChange={() => onToggleAssign(task)}
            aria-label={
              isMine
                ? t("Unassign {{task}} from me", { task: task.title })
                : t("Assign {{task}} to me", { task: task.title })
            }
          />
        )}
      </div>
    </div>
  );
}
