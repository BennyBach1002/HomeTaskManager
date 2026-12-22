import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineSecret } from "firebase-functions/params";
import { handlePresence } from "./presence.js";
import { sendPending } from "./push.js";
import { alertAssignee } from "./taskAlert.js";

initializeApp();

const presenceKeys = defineSecret("PRESENCE_KEYS");

export const presence = onRequest(
  { region: "asia-southeast1", secrets: [presenceKeys], maxInstances: 2 },
  async (request, response) => {
    const { code, data } = await handlePresence({
      db: getFirestore(),
      messaging: getMessaging(),
      keys: presenceKeys.value(),
      method: request.method,
      authorization: request.get("authorization"),
      body: request.body,
    });
    response.status(code).json(data);
  },
);

// The app calls this after it saves a task for someone else, so the alert goes
// out at once instead of waiting for sendPendingPushes.
export const notifyAssignee = onCall({ region: "asia-southeast1", maxInstances: 5 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  try {
    return await alertAssignee({
      db: getFirestore(),
      messaging: getMessaging(),
      callerId: request.auth.uid,
      taskId: String(request.data?.taskId ?? ""),
    });
  } catch (err) {
    if (err.message === "not-in-household") throw new HttpsError("permission-denied", "Not in this household.");
    throw err;
  }
});

// A timer, not a database trigger: Firebase cannot trigger functions from a
// database in asia-southeast3.
export const sendPendingPushes = onSchedule(
  { schedule: "every 1 minutes", region: "asia-southeast1", maxInstances: 1 },
  () => sendPending({ db: getFirestore(), messaging: getMessaging() }),
);
