import { Timestamp } from "firebase/firestore";

export const toTimestamp = (value) => {
  if (value == null || value instanceof Timestamp) return value ?? null;
  return Timestamp.fromDate(value instanceof Date ? value : new Date(value));
};

export const toISO = (ts) => ts?.toDate?.().toISOString() ?? ts ?? null;

// Logs the Firebase error code (e.g. "permission-denied") with the function name.
export const logError = (fnName, err) => {
  console.error(`[${fnName}]`, err?.code ?? "unknown", err?.message ?? err);
};

export const createImageObjectId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};
