import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { sendPending } from "./push.js";

initializeApp();

// A timer, not a database trigger: Firebase cannot trigger functions from a
// database in asia-southeast3.
export const sendPendingPushes = onSchedule(
  { schedule: "every 1 minutes", region: "asia-southeast1", maxInstances: 1 },
  () => sendPending({ db: getFirestore(), messaging: getMessaging() }),
);
