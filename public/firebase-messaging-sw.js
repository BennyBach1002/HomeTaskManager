// Shows phone alerts while the app is closed. It reads the push message itself,
// so the Firebase config is not copied into this public file.

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() ?? {};
  } catch (error) {
    console.error("Could not read the push message:", error);
  }
  const { title = "HomeTasks", body = "" } = payload.notification ?? {};
  // iOS requires every push to show a notification.
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      tag: payload.data?.notificationId,
      data: { taskId: payload.data?.taskId },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const taskId = event.notification.data?.taskId;
  const path = taskId ? `/tasks/${encodeURIComponent(taskId)}` : "/";
  event.waitUntil(self.clients.openWindow(path));
});
