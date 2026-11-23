import { TablerIcon } from "./TablerIcon";

const statusIcon = (icon) => (props) => (
  <TablerIcon icon={icon} {...props} />
);

// Display status only. Priority: Done > Overdue > Taken > Pending.
export const STATUS_META = {
  done: {
    label: "Done",
    badge: "badge-success",
    Icon: statusIcon("circle-check"),
  },
  overdue: {
    label: "Overdue",
    badge: "badge-error",
    Icon: statusIcon("alert-circle"),
  },
  taken: {
    label: "Taken",
    badge: "badge-info",
    Icon: statusIcon("user-circle"),
  },
  pending: {
    label: "Pending",
    badge: "badge-neutral",
    Icon: statusIcon("clock"),
  },
};

export const getTaskStatus = (task) => {
  if (task.status === "completed") return "done";
  if (task.dueDate) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (new Date(task.dueDate) < startOfToday) return "overdue";
  }
  return task.assignedTo ? "taken" : "pending";
};
