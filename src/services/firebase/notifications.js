import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "./client";
import { MAX_NOTIFICATIONS } from "./constants";
import { logError } from "./utils";

/* ------------------------------ Notifications ------------------------------ */

function mapNotification(snapshot) {
  const data = snapshot.data();
  const icon =
    data.type === "task_due_soon"
      ? "clock"
      : data.type === "task_completed"
        ? "check"
        : data.type === "task_taken"
          ? "user-plus"
          : data.type === "member_home"
            ? "home"
            : data.type === "member_left"
              ? "door-exit"
              : "user-circle";
  return {
    id: snapshot.id,
    ...data,
    createdAt: data.createdAt?.toDate?.().toISOString() ?? null,
    readAt: data.readAt?.toDate?.().toISOString() ?? null,
    read: Boolean(data.readAt),
    icon,
  };
}

// Internal helper used by tasks.js. Not re-exported from index.js.
export function addTaskNotification(
  batch,
  { userId, householdId, taskId, taskTitle },
) {
  const notificationRef = doc(collection(db, "users", userId, "notifications"));
  const wasTakenByUser = auth.currentUser?.uid === userId;
  batch.set(notificationRef, {
    type: wasTakenByUser ? "task_taken" : "task_assigned",
    taskId,
    householdId,
    taskTitle: taskTitle || "",
    createdAt: serverTimestamp(),
    readAt: null,
  });
}

async function trimNotifications(userId, notificationDocs) {
  const oldDocs = notificationDocs.slice(MAX_NOTIFICATIONS);
  for (let offset = 0; offset < oldDocs.length; offset += 500) {
    const batch = writeBatch(db);
    oldDocs
      .slice(offset, offset + 500)
      .forEach((notification) => batch.delete(notification.ref));
    await batch.commit();
  }
}

export function observeNotifications(userId, onChange, onError) {
  try {
    const notificationsQuery = query(
      collection(db, "users", userId, "notifications"),
      orderBy("createdAt", "desc"),
    );

    return onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const notifications = snapshot.docs.map(mapNotification);
        onChange(notifications.slice(0, MAX_NOTIFICATIONS));

        if (snapshot.docs.length > MAX_NOTIFICATIONS) {
          trimNotifications(userId, snapshot.docs).catch((err) => {
            logError("observeNotifications cleanup", err);
            onError?.(err);
          });
        }
      },
      (err) => {
        logError("observeNotifications", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeNotifications", err);
    throw err;
  }
}

export async function markNotificationRead(userId, notificationId) {
  try {
    await updateDoc(doc(db, "users", userId, "notifications", notificationId), {
      readAt: serverTimestamp(),
    });
  } catch (err) {
    logError("markNotificationRead", err);
    throw err;
  }
}

export async function markAllNotificationsRead(userId, notifications) {
  try {
    const unreadNotifications = notifications.filter(
      (notification) => !notification.read,
    );
    for (let offset = 0; offset < unreadNotifications.length; offset += 500) {
      const batch = writeBatch(db);
      unreadNotifications
        .slice(offset, offset + 500)
        .forEach((notification) => {
          batch.update(
            doc(db, "users", userId, "notifications", notification.id),
            { readAt: serverTimestamp() },
          );
        });
      await batch.commit();
    }
  } catch (err) {
    logError("markAllNotificationsRead", err);
    throw err;
  }
}

export async function ensureDueSoonNotification(userId, taskId) {
  try {
    const taskRef = doc(db, "tasks", taskId);
    const taskSnapshot = await getDoc(taskRef);
    if (!taskSnapshot.exists()) return;

    const task = taskSnapshot.data();
    const dueAt = task.dueDate?.toMillis?.();
    if (
      task.assignedTo !== userId ||
      task.status === "completed" ||
      !dueAt ||
      dueAt < Date.now() ||
      dueAt > Date.now() + 24 * 60 * 60 * 1000
    ) {
      return;
    }

    const notificationId = `due-soon-${taskId}-${dueAt}`;
    const notificationRef = doc(
      db,
      "users",
      userId,
      "notifications",
      notificationId,
    );

    await runTransaction(db, async (transaction) => {
      const [currentTaskSnapshot, notificationSnapshot] = await Promise.all([
        transaction.get(taskRef),
        transaction.get(notificationRef),
      ]);
      if (notificationSnapshot.exists() || !currentTaskSnapshot.exists()) {
        return;
      }

      const currentTask = currentTaskSnapshot.data();
      const currentDueAt = currentTask.dueDate?.toMillis?.();
      const now = Date.now();
      if (
        currentTask.assignedTo !== userId ||
        currentTask.status === "completed" ||
        currentDueAt !== dueAt ||
        currentDueAt < now ||
        currentDueAt > now + 24 * 60 * 60 * 1000
      ) {
        return;
      }

      transaction.set(notificationRef, {
        type: "task_due_soon",
        taskId,
        householdId: currentTask.householdId,
        taskTitle: currentTask.title || "",
        createdAt: serverTimestamp(),
        readAt: null,
      });
    });
  } catch (err) {
    logError("ensureDueSoonNotification", err);
    throw err;
  }
}
