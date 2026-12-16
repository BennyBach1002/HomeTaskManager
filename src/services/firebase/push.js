import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db, firebaseApp } from "./client";
import { logError } from "./utils";

/* ------------------------------ Phone alerts ------------------------------ */

// This device's token document, so it can be removed later without the SDK.
const STORAGE_KEY = "push-registration";
const SERVICE_WORKER_URL = "/firebase-messaging-sw.js";
// A Firestore write made offline neither resolves nor rejects.
const TIMEOUT_MS = 8000;

function readRegistration() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY));
  } catch (err) {
    logError("readRegistration", err);
    return null;
  }
}

function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out")), TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function hashToken(token) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// iPadOS reports itself as a Mac, so touch points tell them apart.
function isIos() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isInstalled() {
  return Boolean(
    navigator.standalone || window.matchMedia?.("(display-mode: standalone)").matches,
  );
}

// One of: needsInstall, unsupported, notConfigured, blocked, off, on.
export function getPushState(uid) {
  // iOS only offers push to an app opened from the Home Screen.
  if (isIos() && !isInstalled()) return "needsInstall";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported";
  }
  if (!import.meta.env.VITE_FIREBASE_VAPID_KEY) return "notConfigured";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && readRegistration()?.uid === uid ? "on" : "off";
}

async function saveToken(uid, token, locale) {
  const id = await hashToken(token);
  await withTimeout(
    setDoc(doc(db, "users", uid, "pushTokens", id), {
      token,
      locale,
      updatedAt: serverTimestamp(),
    }),
  );
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ uid, id }));
}

// A token or the app language can change while alerts stay on, so a device with
// alerts on saves both again. It never asks for permission.
export async function refreshPush(uid, locale) {
  if (getPushState(uid) !== "on") return;
  try {
    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    if (!(await isSupported())) return;

    await navigator.serviceWorker.register(SERVICE_WORKER_URL);
    const token = await getToken(getMessaging(firebaseApp), {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: await navigator.serviceWorker.ready,
    });
    // Alerts may have been turned off while the token was loading.
    const saved = readRegistration();
    if (saved?.uid !== uid) return;
    await saveToken(uid, token, locale);
    const { id } = readRegistration();
    if (saved.id !== id) await withTimeout(deleteDoc(doc(db, "users", uid, "pushTokens", saved.id)));
  } catch (err) {
    logError("refreshPush", err);
    throw err;
  }
}

// Call straight from a tap: iOS ignores a permission request made after an await.
export async function enablePush(uid, locale) {
  try {
    if ((await Notification.requestPermission()) !== "granted") return getPushState(uid);

    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    if (!(await isSupported())) return "unsupported";

    await navigator.serviceWorker.register(SERVICE_WORKER_URL);
    const token = await getToken(getMessaging(firebaseApp), {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: await navigator.serviceWorker.ready,
    });
    await saveToken(uid, token, locale);
    return "on";
  } catch (err) {
    logError("enablePush", err);
    throw err;
  }
}

export async function disablePush(uid) {
  const saved = readRegistration();
  if (saved?.uid !== uid) return;
  try {
    // Unsubscribing stops delivery to this device even if the delete fails.
    const worker = await navigator.serviceWorker.getRegistration();
    const subscription = await worker?.pushManager.getSubscription();
    await subscription?.unsubscribe();
    await withTimeout(deleteDoc(doc(db, "users", uid, "pushTokens", saved.id)));
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    logError("disablePush", err);
    throw err;
  }
}
