import TablerIcon from "./TablerIcon";

const statusIcon = (icon) => (props) => (
  <TablerIcon icon={icon} {...props} />
);

// Display status only. Priority: Done > Overdue > Taken > Pending.
export const STATUS_META = {
  done: { label: "Done", Icon: statusIcon("circle-check") },
  overdue: { label: "Overdue", Icon: statusIcon("alert-circle") },
  taken: { label: "Taken", Icon: statusIcon("user-circle") },
  pending: { label: "Pending", Icon: statusIcon("clock") },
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