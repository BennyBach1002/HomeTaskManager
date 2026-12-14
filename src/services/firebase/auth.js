import {
  applyActionCode,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
} from "firebase/auth";
import { i18n } from "../../i18n.js";
import { auth } from "./client";
import { logError } from "./utils";
import { createUserProfile } from "./users";
import { disablePush } from "./push";

/* ------------------------------ Auth ------------------------------ */

// Settles once the latest sign-up has written its profile, or failed to.
let registration = Promise.resolve();

// Firebase announces a new account before its profile is written, so the
// announcement waits for the sign-up to finish.
export function observeAuthState(onChange, onError) {
  try {
    const announce = async (user) => {
      await registration;
      // The account may have changed while this waited.
      if (user?.uid === auth.currentUser?.uid) onChange(user);
    };
    return onAuthStateChanged(auth, announce, (err) => {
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

// A new account joins no household and sees no household data until an admin
// adds it. Do not default householdId here.
export function registerWithEmail(details) {
  const attempt = createAccount(details);
  registration = attempt.catch(() => {});
  return attempt;
}

async function createAccount({ displayName, email, password }) {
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
      householdId: null,
      role: "member",
    });
    return credential;
  } catch (err) {
    logError("registerWithEmail", err);
    throw err;
  }
}

// Firebase writes its emails in auth.languageCode, so they match the app.
function setEmailLanguage() {
  auth.languageCode = i18n.resolvedLanguage || "en";
}

export async function resetPassword(email) {
  try {
    setEmailLanguage();
    return await sendPasswordResetEmail(auth, email);
  } catch (err) {
    logError("resetPassword", err);
    throw err;
  }
}

export async function sendVerificationEmail() {
  try {
    setEmailLanguage();
    return await sendEmailVerification(auth.currentUser);
  } catch (err) {
    logError("sendVerificationEmail", err);
    throw err;
  }
}

// reload() does not fire onAuthStateChanged, so the caller updates the store
// with the returned flag. The forced token refresh lets security rules see it.
export async function refreshEmailVerified() {
  try {
    const user = auth.currentUser;
    if (!user) return false;
    await user.reload();
    if (user.emailVerified) await user.getIdToken(true);
    return user.emailVerified;
  } catch (err) {
    logError("refreshEmailVerified", err);
    throw err;
  }
}

// Resolves to the email address of the account the reset link belongs to.
export async function verifyResetCode(code) {
  try {
    return await verifyPasswordResetCode(auth, code);
  } catch (err) {
    logError("verifyResetCode", err);
    throw err;
  }
}

export async function confirmNewPassword(code, password) {
  try {
    return await confirmPasswordReset(auth, code, password);
  } catch (err) {
    logError("confirmNewPassword", err);
    throw err;
  }
}

// Applies a verifyEmail or recoverEmail link.
export async function applyEmailActionCode(code) {
  try {
    return await applyActionCode(auth, code);
  } catch (err) {
    logError("applyEmailActionCode", err);
    throw err;
  }
}

export async function signOutUser() {
  // Must run while still signed in. A failure here must not block sign-out.
  const uid = auth.currentUser?.uid;
  if (uid) await disablePush(uid).catch((err) => logError("signOutUser", err));
  try {
    return await signOut(auth);
  } catch (err) {
    logError("signOutUser", err);
    throw err;
  }
}
