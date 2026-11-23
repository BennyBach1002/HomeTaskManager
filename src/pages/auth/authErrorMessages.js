import { i18n } from "../../i18n";

const authErrorMessages = {
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/user-not-found": "No account was found for this email address.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/email-already-in-use":
    "An account already exists for this email address.",
  "auth/weak-password": "Choose a password with at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
  "auth/network-request-failed":
    "Could not reach Firebase. Check your internet connection.",
  "auth/invalid-api-key":
    "Firebase is not configured. Add your Firebase web app values to .env.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
    "Firebase is not configured. Add your Firebase web app values to .env.",
};

export function getAuthErrorMessage(error) {
  const message = authErrorMessages[error.code];
  return message
    ? i18n.t(message)
    : i18n.t("Authentication failed: {{error}}", { error: error.message });
}
