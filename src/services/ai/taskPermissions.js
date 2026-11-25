// What a signed-in user may change on a task. It mirrors the buttons on the task detail
// page (take, release, complete, reopen), so the chat can do no more than the person
// could do by hand. Admins may change anything. Returns a reason when it is not allowed.
export function taskUpdateDenial({ task, updates, uid, isAdmin }) {
  if (isAdmin) return null;
  const isDone = task.status === "completed";
  const isMine = Boolean(uid) && task.assignedTo === uid;

  for (const [field, value] of Object.entries(updates)) {
    if (field === "assignedTo") {
      const takesOpenTask = value === uid && !task.assignedTo && !isDone;
      const releasesOwnTask = value === null && isMine && !isDone;
      if (takesOpenTask || releasesOwnTask) continue;
      return "Only an admin can assign a task to someone else. A member can only take an unassigned open task or release their own. Tell the user to ask an admin.";
    }
    if (field === "status") {
      const completesOwn = value === "completed" && isMine && !isDone;
      const reopensOwn = value === "pending" && isMine && isDone;
      if (completesOwn || reopensOwn) continue;
      return "Only the person a task is assigned to can complete or reopen it. Tell the user to ask an admin.";
    }
    return `Only an admin can change a task's ${field}. Tell the user to ask an admin.`;
  }
  return null;
}
