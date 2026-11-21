import { useTranslation } from "../i18n.js";
import { STATUS_META, getTaskStatus } from "./Taskstatus.jsx";

// Small status icon (Done / Overdue / Taken / Pending) for the compact rows.
export function TaskStatusIcon({ task }) {
  const { t } = useTranslation();
  const { Icon, badge, label } = STATUS_META[getTaskStatus(task)];
  const text = t(label);

  return (
    <span
      className={`badge badge-soft ${badge} size-6 shrink-0 rounded-md p-0`}
      role="img"
      aria-label={text}
      title={text}
    >
      <Icon className="size-4" />
    </span>
  );
}
