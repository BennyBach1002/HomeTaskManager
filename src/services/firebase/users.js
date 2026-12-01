import {
  arrayUnion,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { validateStatus } from "../members/status.js";
import { parseLights } from "../routines/routines.js";
import { auth, db, storage } from "./client";
import { createImageObjectId, logError } from "./utils";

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

// Takes the uid from Auth, so a caller cannot name another member. The promise
// does not settle while offline, so the UI must not wait for it.
export async function updateMyStatus(input) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to set a status.");
  const status = validateStatus(input);
  try {
    await updateDoc(doc(db, "users", uid), {
      status: { ...status, updatedAt: serverTimestamp() },
    });
  } catch (err) {
    logError("updateMyStatus", err);
    throw err;
  }
}

// Replaces the signed-in member's own list of lights. Like updateMyStatus, the
// promise does not settle while offline.
export async function updateMyLights(ids) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to choose lights.");
  try {
    await updateDoc(doc(db, "users", uid), { lights: parseLights(ids) });
  } catch (err) {
    logError("updateMyLights", err);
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
