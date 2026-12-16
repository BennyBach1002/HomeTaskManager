const notificationTitleKeys = {
  task_assigned: "Task assigned to you",
  task_taken: "You took this task",
  task_due_soon: "Task due within 24 hours",
  task_completed: "Task completed",
  member_home: "A family member is home",
  member_left: "A family member left home",
};

export function getNotificationTitle(notification, t) {
  const key = notificationTitleKeys[notification.type];
  if (key) return t(key);

  const legacyTitles = [
    "Task assigned to you",
    "You took this task",
    "Task due within 24 hours",
    "Task completed",
  ];
  const legacyIndex = legacyTitles.indexOf(notification.title);
  return legacyIndex >= 0 ? t(legacyTitles[legacyIndex]) : notification.title;
}

export function getNotificationMessage(notification) {
  return notification.taskTitle ?? notification.message ?? "";
}
