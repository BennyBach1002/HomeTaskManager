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
import { auth } from "./client";
import { AuCoHouseholdId } from "./constants";
import { logError } from "./utils";
import { createUserProfile } from "./users";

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
