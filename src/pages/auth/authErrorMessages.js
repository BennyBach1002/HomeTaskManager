import { i18n } from "../../i18n";

const authErrorMessages = {
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/user-not-found": "No account was found for this email address.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/email-already-in-use":
    "An account already exists for this email address.",
  "auth/weak-password": "Choose a password with at least 6 characters.",
  "auth/password-does-not-meet-requirements":
    "This password does not meet the account's password rules. Choose a stronger one.",
  "auth/expired-action-code": "This link has expired. Request a new one.",
  "auth/invalid-action-code":
    "This link is not valid. It may have been used already.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
  "auth/network-request-failed":
    "Could not reach Firebase. Check your internet connection.",
  "auth/invalid-api-key":
    "Firebase is not configured. Add your Firebase web app values to .env.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
    "Firebase is not configured. Add your Firebase web app values to .env.",
};

// Codes that mean the email link can never work again; asking again won't help.
const deadLinkCodes = new Set([
  "auth/expired-action-code",
  "auth/invalid-action-code",
  "auth/user-disabled",
  "auth/user-not-found",
]);

export function isDeadLinkError(error) {
  return deadLinkCodes.has(error?.code);
}

export function getAuthErrorMessage(error) {
  const message = authErrorMessages[error.code];
  return message
    ? i18n.t(message)
    : i18n.t("Authentication failed: {{error}}", { error: error.message });
}
