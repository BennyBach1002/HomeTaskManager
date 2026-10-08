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
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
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
    });

    if (assignedTo) {
      batch.update(doc(db, "users", assignedTo), {
        myTasks: arrayUnion(taskRef.id),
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

    const batch = writeBatch(db);
    batch.update(taskRef, data);

    // Keep users.myTasks in sync when the assignee changes.
    if ("assignedTo" in data) {
      const previous = snap.data().assignedTo;
      const next = data.assignedTo;
      if (previous !== next) {
        if (previous) {
          batch.update(doc(db, "users", previous), {
            myTasks: arrayRemove(taskId),
          });
        }
        if (next) {
          batch.update(doc(db, "users", next), {
            myTasks: arrayUnion(taskId),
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
    if (!householdId) throw new Error("A household is required to save a document.");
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
