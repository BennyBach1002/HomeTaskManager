import {
  addDoc,
  arrayRemove,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { parseStatus } from "../members/status.js";
import { parseLights } from "../routines/routines.js";
import { auth, db } from "./client";
import { logError } from "./utils";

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

// Sends { id, name } for households/{householdId}, or null when the record does
// not exist. name is null when the record has no usable name.
export function observeHousehold(householdId, onChange, onError) {
  try {
    return onSnapshot(
      doc(db, "households", householdId),
      (snap) => {
        if (!snap.exists()) return onChange(null);
        const name = snap.data().name;
        onChange({
          id: snap.id,
          name: typeof name === "string" && name.trim() ? name.trim() : null,
        });
      },
      (err) => {
        logError("observeHousehold", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeHousehold", err);
    throw err;
  }
}

// One batch, so users/{memberId} and households/{householdId} never disagree. The
// checks below run only in the browser. They enforce nothing against a direct Firestore write.
export async function removeHouseholdMember(householdId, memberId) {
  if (!householdId) throw new Error("A household is required.");
  if (!memberId) throw new Error("A household member is required.");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to remove a member.");
  if (memberId === uid) throw new Error("You cannot remove yourself.");
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "users", memberId), {
      householdId: null,
      role: "member",
      // Presence and light picks must not follow the person into another household.
      status: deleteField(),
      lights: deleteField(),
    });
    batch.update(doc(db, "households", householdId), {
      memberIds: arrayRemove(memberId),
    });
    await batch.commit();
  } catch (err) {
    logError("removeHouseholdMember", err);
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
            status: parseStatus(d.data().status),
            lights: parseLights(d.data().lights),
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
