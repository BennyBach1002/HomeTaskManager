// Barrel file: keeps the original public API so existing imports keep working.

export { analytics, auth, db, firebaseConfig } from "./client";

export {
  observeAuthState,
  loginWithEmail,
  registerWithEmail,
  resetPassword,
  signOutUser,
  sendVerificationEmail,
  refreshEmailVerified,
  verifyResetCode,
  confirmNewPassword,
  applyEmailActionCode,
} from "./auth";

export {
  createUserProfile,
  getUserProfile,
  uploadProfilePicture,
  updateHouseholdMemberRole,
} from "./users";

export {
  createHousehold,
  initHousehold,
  deleteHousehold,
  removeHouseholdMember,
  observeHouseholdMembers,
} from "./households";

export {
  INVITE_INVALID,
  INVITE_ALREADY_IN_HOUSEHOLD,
  normalizeInviteCode,
  formatInviteCode,
  createInvite,
  observeHouseholdInvites,
  cancelInvite,
  joinHouseholdWithInvite,
} from "./invites";

export { observeAiLogs } from "./aiLogs";

export {
  createTask,
  updateTask,
  completeTask,
  deleteTask,
  getAllTasks,
  observeTasks,
} from "./tasks";

export {
  observeDocuments,
  createDocument,
  deleteDocument,
} from "./documents";

export {
  createExpense,
  updateExpense,
  deleteExpense,
  observeExpenses,
  markDocumentPaid,
} from "./expenses";

export {
  observeNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  ensureDueSoonNotification,
} from "./notifications";

export { observeMeterReadings } from "./meters";
