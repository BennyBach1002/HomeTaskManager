// Turns one inbox item into phone alerts. No Firebase imports, so the app's
// test runner can load it without the function dependencies.

// Only this folder is deployed, so the titles are copied from src/locales.
// A test keeps them the same. task_taken is left out: nobody is told about
// their own tap.
export const TITLES = {
  task_assigned: {
    en: "Task assigned to you",
    vi: "Bạn được giao một công việc",
    "zh-CN": "有任务分配给您",
  },
  task_due_soon: {
    en: "Task due within 24 hours",
    vi: "Công việc sẽ đến hạn trong vòng 24 giờ",
    "zh-CN": "任务将在 24 小时内到期",
  },
  member_home: {
    en: "A family member is home",
    vi: "Một thành viên đã về nhà",
    "zh-CN": "有家人到家了",
  },
  member_left: {
    en: "A family member left home",
    vi: "Một thành viên đã rời nhà",
    "zh-CN": "有家人离家了",
  },
  task_completed: {
    en: "Task completed",
    vi: "Công việc đã hoàn thành",
    "zh-CN": "任务已完成",
  },
};

const DEAD_TOKEN_CODES = [
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
];

// The push payload limit is 4 kB, and a lock screen shows far less.
const MAX_BODY = 200;

export async function sendPush({ db, messaging, userId, notificationId, notification }) {
  const titles = TITLES[notification?.type];
  if (!titles) return;

  const { docs } = await db.collection(`users/${userId}/pushTokens`).get();
  const devices = docs.filter((device) => device.data().token);
  if (devices.length === 0) return;

  // firebase-messaging-sw.js reads exactly these four fields.
  const { responses } = await messaging.sendEach(
    devices.map((device) => {
      const { token, locale } = device.data();
      return {
        token,
        webpush: {
          notification: {
            title: titles[locale] ?? titles.en,
            body: String(notification.taskTitle ?? "").slice(0, MAX_BODY),
          },
          // A second run carries the same id, so the alert is replaced.
          data: { taskId: String(notification.taskId ?? ""), notificationId },
        },
      };
    }),
  );

  await Promise.all(
    responses.map(({ error }, index) => {
      if (!error) return null;
      if (DEAD_TOKEN_CODES.includes(error.code)) return devices[index].ref.delete();
      console.error(`Could not send an alert to ${userId}:`, error.code);
      return null;
    }),
  );
}

// Saves an inbox item for each user and alerts their phones now, without
// waiting for sendPendingPushes. Any function can call it: chat, events, ping.
// A failed send leaves `pushed` unset, so the timer retries within LOOKBACK_MS.
// `notification` needs a `type` that is in TITLES; `taskTitle` is the alert body.
export async function ping({ db, messaging, userIds, notification, now = new Date() }) {
  const results = await Promise.allSettled(
    userIds.map(async (userId) => {
      const ref = db.collection(`users/${userId}/notifications`).doc();
      const item = { ...notification, createdAt: now, readAt: null };
      await ref.set(item);
      await sendPush({ db, messaging, userId, notificationId: ref.id, notification: item });
      await ref.update({ pushed: true });
    }),
  );

  const failed = results.filter(({ status }) => status === "rejected");
  for (const { reason } of failed) console.error("Could not ping a user:", reason);
  return { sent: results.length - failed.length, failed: failed.length };
}

// Older items are given up on, so an outage does not replay days of alerts.
const LOOKBACK_MS = 10 * 60 * 1000;

export async function sendPending({ db, messaging, now = Date.now() }) {
  const { docs } = await db
    .collectionGroup("notifications")
    .where("createdAt", ">", new Date(now - LOOKBACK_MS))
    .get();

  const results = await Promise.allSettled(
    docs
      .filter((item) => !item.data().pushed)
      .map(async (item) => {
        await sendPush({
          db,
          messaging,
          userId: item.ref.parent.parent.id,
          notificationId: item.id,
          notification: item.data(),
        });
        // Marked after sending: a failure here resends, and the same
        // notification id replaces the alert. A boolean, because the app puts
        // every field in Redux, which cannot hold a Timestamp.
        await item.ref.update({ pushed: true });
      }),
  );

  for (const { status, reason } of results) {
    if (status === "rejected") console.error("Could not send a notification:", reason);
  }
}
