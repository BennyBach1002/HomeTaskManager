// Alerts the person a task was just given to. No Firebase imports, so the app's
// test runner can load it. The Admin SDK skips src/firebase.rule, so the checks
// below are the only guard: the caller, the task and the assignee must share a
// household.
import { ping } from "./push.js";

// shortcut: the window only limits repeat calls, it does not stop them; add a
// per-task marker if someone ever spams it.
const FRESH_MS = 2 * 60 * 1000;

export async function alertAssignee({ db, messaging, callerId, taskId, now = Date.now() }) {
  const none = { sent: 0, failed: 0 };
  const task = (await db.doc(`tasks/${taskId}`).get()).data();
  const assigneeId = task?.assignedTo;
  // Taking your own task is shown in the app only, never as an alert.
  if (!assigneeId || assigneeId === callerId) return none;
  // Only an assignment made just now, so an old task cannot be replayed.
  if (now - (task.assignedAt?.toMillis?.() ?? 0) > FRESH_MS) return none;

  const [caller, assignee] = await Promise.all([
    db.doc(`users/${callerId}`).get(),
    db.doc(`users/${assigneeId}`).get(),
  ]);
  const { householdId } = task;
  if (!householdId || caller.data()?.householdId !== householdId || assignee.data()?.householdId !== householdId) {
    throw new Error("not-in-household");
  }

  return ping({
    db,
    messaging,
    userIds: [assigneeId],
    notification: { type: "task_assigned", taskId, householdId, taskTitle: task.title ?? "" },
  });
}
