import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { sendPush } from "./push.js";

initializeApp();

export const sendNotificationPush = onDocumentCreated(
  {
    document: "users/{userId}/notifications/{notificationId}",
    // Must be allowed by the Firestore location. Check it before deploying.
    region: "asia-southeast1",
    maxInstances: 5,
  },
  (event) =>
    sendPush({
      db: getFirestore(),
      messaging: getMessaging(),
      userId: event.params.userId,
      notificationId: event.params.notificationId,
      notification: event.data?.data(),
    }),
);
