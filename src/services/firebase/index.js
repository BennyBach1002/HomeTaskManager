// Barrel file: keeps the original public API so existing imports keep working.

export { analytics, auth, db, firebaseConfig } from "./client";

export {
  observeAuthState,
  loginWithEmail,
  registerWithEmail,
  resetPassword,
  signOutUser,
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
  observeHouseholdMembers,
} from "./households";

export {
  createTask,
  updateTask,
  deleteTask,
  getAllTasks,
  observeTasks,
} from "./tasks";

export {
  getAllDocuments,
  createDocument,
  deleteDocument,
} from "./documents";

export {
  observeNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  ensureDueSoonNotification,
} from "./notifications";
