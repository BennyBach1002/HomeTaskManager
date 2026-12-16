import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineSecret } from "firebase-functions/params";
import { handlePresence } from "./presence.js";
import { sendPending } from "./push.js";

initializeApp();

const presenceKeys = defineSecret("PRESENCE_KEYS");

export const presence = onRequest(
  { region: "asia-southeast1", secrets: [presenceKeys], maxInstances: 2 },
  async (request, response) => {
    const { code, data } = await handlePresence({
      db: getFirestore(),
      keys: presenceKeys.value(),
      method: request.method,
      authorization: request.get("authorization"),
      body: request.body,
    });
    response.status(code).json(data);
  },
);

// A timer, not a database trigger: Firebase cannot trigger functions from a
// database in asia-southeast3.
export const sendPendingPushes = onSchedule(
  { schedule: "every 1 minutes", region: "asia-southeast1", maxInstances: 1 },
  () => sendPending({ db: getFirestore(), messaging: getMessaging() }),
);
