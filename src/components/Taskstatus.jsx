import {
  HiMiniCheckCircle,
  HiMiniClock,
  HiMiniExclamationCircle,
  HiMiniUserCircle,
} from "react-icons/hi2";

// Display status only. Priority: Done > Overdue > Taken > Pending.
export const STATUS_META = {
  done: { label: "Done", Icon: HiMiniCheckCircle },
  overdue: { label: "Overdue", Icon: HiMiniExclamationCircle },
  taken: { label: "Taken", Icon: HiMiniUserCircle },
  pending: { label: "Pending", Icon: HiMiniClock },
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