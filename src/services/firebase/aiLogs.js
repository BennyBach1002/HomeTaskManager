import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { db } from "./client";
import { logError } from "./utils";

/* -------------------------------- AI logs --------------------------------- */

const MAX_AI_LOGS = 20;

// Log shape: { id, type: 'chat' | 'error', message, createdAt }
function mapAiLog(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    type: data.type === "error" ? "error" : "chat",
    message: data.message ?? "",
    createdAt: data.createdAt?.toDate?.().toISOString() ?? null,
  };
}

export function observeAiLogs(userId, onChange, onError) {
  try {
    const logsQuery = query(
      collection(db, "users", userId, "aiLogs"),
      orderBy("createdAt", "desc"),
      limit(MAX_AI_LOGS),
    );

    return onSnapshot(
      logsQuery,
      (snapshot) => onChange(snapshot.docs.map(mapAiLog)),
      (err) => {
        logError("observeAiLogs", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeAiLogs", err);
    throw err;
  }
}
