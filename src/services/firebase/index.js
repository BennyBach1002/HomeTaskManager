import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db, storage } from "./client";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";

export { analytics, auth, db, firebaseConfig } from "./client";

const toTimestamp = (value) => {
  if (value == null || value instanceof Timestamp) return value ?? null;
  return Timestamp.fromDate(value instanceof Date ? value : new Date(value));
};

// Logs the Firebase error code (e.g. "permission-denied") with the function name.
const logError = (fnName, err) => {
  console.error(`[${fnName}]`, err?.code ?? "unknown", err?.message ?? err);
};

// Global Variable
const AuCoHouseholdId = "ewSBFMYUyOCe7JYMKIlp";

/* ------------------------------ Auth ------------------------------ */

export function observeAuthState(onChange, onError) {
  try {
    return onAuthStateChanged(auth, onChange, (err) => {
      logError("observeAuthState", err);
      onError?.(err);
    });
  } catch (err) {
    logError("observeAuthState", err);
    throw err;
  }
}

export async function loginWithEmail({ email, password, rememberMe }) {
  try {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence,
    );
    return await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    logError("loginWithEmail", err);
    throw err;
  }
}

export async function registerWithEmail({
  displayName,
  email,
  password,
  householdId = AuCoHouseholdId,
  role = "member",
}) {
  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    );
    // Update Auth.current User
    await updateProfile(credential.user, { displayName });
    // Update Firestore user doc
    await createUserProfile(credential.user, {
      displayName,
      householdId,
      email,
      role,
    });
    return credential;
  } catch (err) {
    logError("registerWithEmail", err);
    throw err;
  }
}

export async function resetPassword(email) {
  try {
    return await sendPasswordResetEmail(auth, email);
  } catch (err) {
    logError("resetPassword", err);
    throw err;
  }
}

export async function signOutUser() {
  try {
    return await signOut(auth);
  } catch (err) {
    logError("signOutUser", err);
    throw err;
  }
}

/* ----------------------------- Users ------------------------------ */

// Doc ID is the Auth uid.
export async function createUserProfile(
  user,
  { displayName, householdId = null, role = "member" },
) {
  try {
    const batch = writeBatch(db);

    batch.set(doc(db, "users", user.uid), {
      displayName: displayName ?? user.displayName ?? "",
      email: user.email ?? null,
      myTasks: [],
      householdId,
      role,
      createdAt: serverTimestamp(),
      profilePicture: user.profilePicture ?? null,
    });
    // Guard for future more household
    if (householdId) {
      batch.update(doc(db, "households", householdId), {
        memberIds: arrayUnion(user.uid),
      });
    }

    await batch.commit();
  } catch (err) {
    logError("createUserProfile", err);
    throw err;
  }
}

export async function getUserProfile(uid) {
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    logError("getUserProfile", err);
    throw err;
  }
}

export async function uploadProfilePicture(file) {
  if (!auth.currentUser)
    throw new Error("You must be signed in to update your profile picture.");
  if (!file?.type?.startsWith("image/")) {
    throw new Error("Profile pictures must be image files.");
  }
  if (file.size >= 5 * 1024 * 1024) {
    throw new Error("Profile pictures must be smaller than 5 MB.");
  }

  const user = auth.currentUser;
  const userRef = doc(db, "users", user.uid);
  const pictureRef = ref(
    storage,
    `profilePics/${user.uid}/${createImageObjectId()}`,
  );

  try {
    // Upload the new image and get its download URL
    await uploadBytes(pictureRef, file, { contentType: file.type });
    const downloadUrl = await getDownloadURL(pictureRef);

    // Update the user document with the new profile picture URL
    await updateDoc(userRef, {
      profilePicture: downloadUrl,
    });

    return downloadUrl;
  } catch (err) {
    logError("uploadProfilePicture", err);
    try {
      await deleteObject(pictureRef);
    } catch (cleanupError) {
      if (cleanupError?.code !== "storage/object-not-found") {
        console.error(
          "Could not clean up the failed profile picture upload:",
          cleanupError,
        );
      }
    }
    throw err;
  }
}

export async function updateHouseholdMemberRole(memberId, role) {
  if (!memberId) throw new Error("A household member is required.");
  if (role !== "admin" && role !== "member") {
    throw new Error("Role must be admin or member.");
  }
  try {
    await updateDoc(doc(db, "users", memberId), { role });
  } catch (err) {
    logError("updateHouseholdMemberRole", err);
    throw err;
  }
}

/* --------------------------- Households --------------------------- */

export async function createHousehold({ name, address }) {
  try {
    const ref = await addDoc(collection(db, "households"), {
      name,
      address,
      createdAt: serverTimestamp(),
      memberIds: [],
    });
    return ref.id;
  } catch (err) {
    logError("createHousehold", err);
    throw err;
  }
}

// Creates the single household only if none exists yet. Returns its id.
export async function initHousehold({ name, address }) {
  try {
    const existing = await getDocs(
      query(collection(db, "households"), limit(1)),
    );
    if (!existing.empty) return existing.docs[0].id;
    return await createHousehold({ name, address });
  } catch (err) {
    logError("initHousehold", err);
    throw err;
  }
}

// Note: does not touch users' householdId or the household's tasks.
export async function deleteHousehold(householdId) {
  try {
    await deleteDoc(doc(db, "households", householdId));
  } catch (err) {
    logError("deleteHousehold", err);
    throw err;
  }
}

/* ------------------------------ Tasks ------------------------------ */

export async function createTask({
  householdId = AuCoHouseholdId,
  title,
  description = "",
  category = "",
  status = "todo",
  assignedTo = null,
  createdBy,
  dueDate = null,
}) {
  try {
    const taskRef = doc(collection(db, "tasks"));
    const batch = writeBatch(db);

    batch.set(taskRef, {
      householdId,
      title,
      description,
      category,
      status,
      assignedTo,
      createdBy,
      dueDate: toTimestamp(dueDate),
      createdAt: serverTimestamp(),
      assignedAt: assignedTo ? serverTimestamp() : null,
      completedAt: status === "completed" ? serverTimestamp() : null,
    });

    if (assignedTo) {
      batch.update(doc(db, "users", assignedTo), {
        myTasks: arrayUnion(taskRef.id),
      });
      addTaskNotification(batch, {
        userId: assignedTo,
        householdId,
        taskId: taskRef.id,
        taskTitle: title,
      });
    }

    await batch.commit();
    return taskRef.id;
  } catch (err) {
    logError("createTask", err);
    throw err;
  }
}

export async function updateTask(taskId, updates) {
  try {
    const taskRef = doc(db, "tasks", taskId);
    const snap = await getDoc(taskRef);
    if (!snap.exists()) throw new Error("Task not found");

    const data = { ...updates };
    if ("dueDate" in data) data.dueDate = toTimestamp(data.dueDate);
    const previous = snap.data();
    if (
      "assignedTo" in data &&
      data.assignedTo !== (previous.assignedTo ?? null)
    ) {
      data.assignedAt = data.assignedTo ? serverTimestamp() : null;
    }
    if ("status" in data && data.status !== previous.status) {
      data.completedAt = data.status === "completed" ? serverTimestamp() : null;
    }

    const batch = writeBatch(db);
    batch.update(taskRef, data);

    // Keep users.myTasks in sync when the assignee changes.
    if ("assignedTo" in data) {
      const previousAssignee = previous.assignedTo;
      const next = data.assignedTo;
      if (previousAssignee !== next) {
        if (previousAssignee) {
          batch.update(doc(db, "users", previousAssignee), {
            myTasks: arrayRemove(taskId),
          });
        }
        if (next) {
          batch.update(doc(db, "users", next), {
            myTasks: arrayUnion(taskId),
          });
          addTaskNotification(batch, {
            userId: next,
            householdId: previous.householdId,
            taskId,
            taskTitle: data.title ?? previous.title,
          });
        }
      }
    }

    await batch.commit();
  } catch (err) {
    logError("updateTask", err);
    throw err;
  }
}

export async function deleteTask(taskId) {
  try {
    const taskRef = doc(db, "tasks", taskId);
    const snap = await getDoc(taskRef);
    if (!snap.exists()) return;

    const batch = writeBatch(db);
    batch.delete(taskRef);

    const { assignedTo } = snap.data();
    if (assignedTo) {
      batch.update(doc(db, "users", assignedTo), {
        myTasks: arrayRemove(taskId),
      });
    }

    await batch.commit();
  } catch (err) {
    logError("deleteTask", err);
    throw err;
  }
}

const toISO = (ts) => ts?.toDate?.().toISOString() ?? ts ?? null;

const mapTask = (d) => {
  // why we need this
  // ex: snap.docs[0]
  // a DocumentSnapshot, not your task:
  //   .id      -> "abc123"
  //   .data()  -> { title: "Wash dishes", status: "pending", dueDate: Timestamp, ... }
  const data = d.data();
  return {
    id: d.id,
    ...data,
    createdAt: toISO(data.createdAt),
    assignedAt: toISO(data.assignedAt),
    completedAt: toISO(data.completedAt),
    dueDate: toISO(data.dueDate),
  };
};

export async function getAllTasks(householdId = AuCoHouseholdId) {
  try {
    const q = query(
      collection(db, "tasks"),
      where("householdId", "==", householdId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapTask);
  } catch (err) {
    logError("getAllTasks", err);
    throw err;
  }
}

export function observeTasks(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "tasks"),
      where("householdId", "==", householdId),
    );
    return onSnapshot(
      q,
      (snap) => onChange(snap.docs.map(mapTask)),
      (err) => {
        logError("observeTasks", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeTasks", err);
    throw err;
  }
}
/* ------------------------------ Online household data sharing ------------------------------ */

export function observeHouseholdMembers(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "users"),
      where("householdId", "==", householdId),
    );
    return onSnapshot(
      q,
      (snap) =>
        onChange(
          snap.docs.map((d) => ({
            id: d.id,
            displayName: d.data().displayName ?? "",
            email: d.data().email ?? "",
            role: d.data().role ?? "member",
            profilePicture: d.data().profilePicture ?? null,
          })),
        ),
      (err) => {
        logError("observeHouseholdMembers", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeHouseholdMembers", err);
    throw err;
  }
}

export async function deleteDocument(documentId, images = []) {
  try {
    if (!documentId) {
      throw new Error("A document ID is required to delete a document.");
    }

    // 1. Delete all attached images from Firebase Storage first
    if (Array.isArray(images) && images.length > 0) {
      await Promise.all(
        images.map(async (image) => {
          if (!image.storagePath) return;
          try {
            const imageRef = ref(storage, image.storagePath);
            await deleteObject(imageRef);
          } catch (storageErr) {
            // Log but don't fail the whole deletion if a single file is already gone
            logError("deleteDocument storage cleanup", storageErr);
          }
        }),
      );
    }

    // 2. Delete the document from Firestore
    const documentRef = doc(db, "documents", documentId);
    await deleteDoc(documentRef);

    return { id: documentId };
  } catch (err) {
    logError("deleteDocument", err);
    throw err;
  }
}

/* ------------------------------ Documents ------------------------------ */

const mapDocument = (snapshot) => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    ...data,
    createdAt: data.createdAt?.toDate?.().toISOString() ?? null,
    updatedAt: data.updatedAt?.toDate?.().toISOString() ?? null,
  };
};

const createImageObjectId = () => {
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

export async function getAllDocuments(householdId) {
  try {
    const q = query(
      collection(db, "documents"),
      where("householdId", "==", householdId),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(mapDocument);
  } catch (err) {
    logError("getAllDocuments", err);
    throw err;
  }
}

export async function createDocument({
  householdId,
  createdBy,
  title,
  category,
  provider = "",
  referenceNumber = "",
  amount = null,
  currency = "",
  billingPeriodStart = "",
  billingPeriodEnd = "",
  dueDate = "",
  renewalDate = "",
  description = "",
  responsibleMemberId = "",
  images = [],
}) {
  try {
    if (!householdId)
      throw new Error("A household is required to save a document.");
    if (images.some((image) => !image.type.startsWith("image/"))) {
      throw new Error("Documents can only include image attachments.");
    }

    const documentRef = doc(collection(db, "documents"));
    const uploadedImages = [];
    const uploadedRefs = [];

    try {
      for (const [index, image] of images.entries()) {
        const imageRef = ref(
          storage,
          `documents/${documentRef.id}/images/${createImageObjectId()}-${index}`,
        );
        const upload = await uploadBytes(imageRef, image);
        uploadedRefs.push(imageRef);
        uploadedImages.push({
          name: image.name,
          contentType: upload.metadata.contentType ?? image.type,
          size: image.size,
          storagePath: imageRef.fullPath,
          downloadUrl: await getDownloadURL(imageRef),
        });
      }

      await setDoc(documentRef, {
        householdId,
        title: title.trim(),
        category,
        provider: provider.trim(),
        referenceNumber: referenceNumber.trim(),
        amount: amount === "" || amount == null ? null : Number(amount),
        currency: currency.trim(),
        billingPeriodStart: billingPeriodStart || null,
        billingPeriodEnd: billingPeriodEnd || null,
        dueDate: dueDate || null,
        renewalDate: renewalDate || null,
        description: description.trim(),
        responsibleMemberId: responsibleMemberId || null,
        images: uploadedImages,
        createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      await Promise.all(
        uploadedRefs.map(async (imageRef) => {
          try {
            await deleteObject(imageRef);
          } catch (cleanupError) {
            logError("createDocument cleanup", cleanupError);
          }
        }),
      );
      throw err;
    }

    return {
      id: documentRef.id,
      householdId,
      title: title.trim(),
      category,
      provider: provider.trim(),
      referenceNumber: referenceNumber.trim(),
      amount: amount === "" || amount == null ? null : Number(amount),
      currency: currency.trim(),
      billingPeriodStart: billingPeriodStart || null,
      billingPeriodEnd: billingPeriodEnd || null,
      dueDate: dueDate || null,
      renewalDate: renewalDate || null,
      description: description.trim(),
      responsibleMemberId: responsibleMemberId || null,
      images: uploadedImages,
      createdBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    logError("createDocument", err);
    throw err;
  }
}

/* ------------------------------ Notifications ------------------------------ */

const MAX_NOTIFICATIONS = 15;

function mapNotification(snapshot) {
  const data = snapshot.data();
  const icon =
    data.type === "task_due_soon"
      ? "clock"
      : data.type === "task_completed"
        ? "check"
        : data.type === "task_taken"
          ? "user-plus"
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

function addTaskNotification(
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
