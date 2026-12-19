import { useTranslation } from "./i18n.js";
import { lazy, Suspense, useEffect } from "react";
import { Provider, useDispatch, useSelector } from "react-redux";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";
import { HomePage } from "./pages/home/HomePage";
import { MyTasksPage } from "./pages/task/MyTasksPage.jsx";
import { TaskDetailPage } from "./pages/task/TaskDetailPage.jsx";
import { MeterPage } from "./pages/utility/MeterPage.jsx";
import { DocumentsPage } from "./pages/document/DocumentsPage.jsx";
import { DocumentDetailPage } from "./pages/document/DocumentDetailPage.jsx";
import { ProfilePage } from "./pages/profile/ProfilePage.jsx";
import { NotificationsPage } from "./pages/profile/NotificationsPage.jsx";
import { HouseholdMembersPage } from "./pages/profile/HouseholdMembersPage.jsx";
import { FinancePage } from "./pages/finance/FinancePage.jsx";
import { SmartHomePage } from "./pages/smarthome/SmartHomePage.jsx";
import { CctvPage } from "./pages/cctv/CctvPage.jsx";
import { ChatPage } from "./pages/chat/ChatPage.jsx";
import { NoHouseholdPage } from "./pages/household/NoHouseholdPage.jsx";
import { ErrorScreen } from "./components/ErrorScreen";
import { store } from "./store/store";
import { SkeletonScreen } from "./components/SkeletonScreen";
import {
  createUserProfile,
  getUserProfile,
  ensureDueSoonNotification,
  refreshPush,
  observeAuthState,
  observeDocuments,
  observeExpenses,
  observeHouseholdMembers,
  observeMeterReadings,
  observeNotifications,
  observeTasks,
} from "./services/firebase";
import { setAuthError, setAuthLoading, setAuthUser } from "./store/authSlice";
import {
  clearTasks,
  setTasks,
  setTasksError,
  setTasksLoading,
} from "./store/tasksSlice";
import {
  clearMembers,
  setMembers,
  setMembersError,
  setMembersLoading,
} from "./store/membersSlice";
import {
  clearDocuments,
  setDocuments,
  setDocumentsError,
  setDocumentsLoading,
} from "./store/documentsSlice";
import {
  clearExpenses,
  setExpenses,
  setExpensesError,
  setExpensesLoading,
} from "./store/expensesSlice";
import {
  clearMeterReadings,
  setMeterReadings,
  setMeterReadingsError,
  setMeterReadingsLoading,
} from "./store/metersSlice";
import {
  clearNotifications,
  setNotifications,
  setNotificationsError,
  setNotificationsLoading,
} from "./store/notificationsSlice";
import { clearAqara, loadAqaraSwitches } from "./store/aqaraSlice";
import { clearChat } from "./store/chatSlice";

const LoginPage = lazy(() =>
  import("./pages/auth/LoginPage").then((module) => ({ default: module.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("./pages/auth/RegisterPage").then((module) => ({ default: module.RegisterPage })),
);
const ResetPasswordPage = lazy(() =>
  import("./pages/auth/ResetPasswordPage").then((module) => ({ default: module.ResetPasswordPage })),
);
const AuthActionPage = lazy(() =>
  import("./pages/auth/AuthActionPage").then((module) => ({ default: module.AuthActionPage })),
);

function AuthLoading() {
  const { t } = useTranslation();
  return (
    <div
      className="grid min-h-dvh place-items-center p-4"
      role="status"
      aria-label={t("Checking sign-in")}
    >
      <div className="w-full max-w-md">
        <SkeletonScreen />
      </div>
    </div>
  );
}

// Gate for route groups. Signed-in users get the app, guests get the auth pages.
function AuthGate({ guest = false }) {
  const { t } = useTranslation();
  const authState = useSelector((state) => state.auth);

  if (authState.status === "loading") {
    return <AuthLoading />;
  }

  if (authState.status === "error") {
    return (
      <ErrorScreen
        message={t("Could not verify your sign-in status: {{error}}", {
          error: authState.error,
        })}
      />
    );
  }

  if (guest) {
    return authState.user ? (
      <Navigate to="/" replace />
    ) : (
      <Suspense fallback={<AuthLoading />}>
        <Outlet />
      </Suspense>
    );
  }

  return authState.user ? <Outlet /> : <Navigate to="/login" replace />;
}

// Inside AuthGate, so the profile has loaded and householdId is final. A signed-in user
// with no household gets only Home (the no-household screen) and Profile.
function HouseholdGate() {
  const householdId = useSelector((state) => state.auth.user?.householdId);
  return householdId ? <Outlet /> : <Navigate to="/" replace />;
}

function HomeRoute() {
  const householdId = useSelector((state) => state.auth.user?.householdId);
  return householdId ? <HomePage /> : <NoHouseholdPage />;
}

function AppContent() {
  const { i18n } = useTranslation();
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.mode);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    document.documentElement.style.backgroundColor = "var(--color-base-200)";
    document.body.style.backgroundColor = "var(--color-base-200)";
    document.body.style.color = "var(--color-base-content)";
    try {
      window.localStorage.setItem("app-theme", theme);
    } catch (error) {
      console.error("Could not save app theme:", error);
    }
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        getComputedStyle(document.documentElement)
          .getPropertyValue("--color-base-200")
          .trim() || "#f5f5f7",
      );
  }, [theme]);

  // Auth observer
  useEffect(() => {
    dispatch(setAuthLoading());
    let currentUid = null;
    const unsubscribe = observeAuthState(
      async (user) => {
        if (!user) {
          currentUid = null;
          dispatch(setAuthUser(null));
          return;
        }
        currentUid = user.uid;
        try {
          let profile = await getUserProfile(user.uid);
          if (currentUid !== user.uid) return;
          // A sign-up that never saved its profile is repaired here.
          if (!profile) {
            await createUserProfile(user, {});
            profile = await getUserProfile(user.uid);
            if (currentUid !== user.uid) return;
          }
          dispatch(
            setAuthUser({
              uid: profile.id,
              email: profile.email,
              displayName: profile.displayName,
              profilePicture: profile.profilePicture,
              // The Firestore profile has no such field; Firebase Auth owns it.
              emailVerified: user.emailVerified,
              role: profile?.role ?? "member",
              householdId: profile?.householdId ?? null,
            }),
          );
        } catch (err) {
          if (currentUid === user.uid) dispatch(setAuthError(err.message));
        }
      },
      (err) => dispatch(setAuthError(err.message)),
    );
    return () => {
      currentUid = null;
      unsubscribe();
    };
  }, [dispatch]);
  const householdId = useSelector((state) => state.auth.user?.householdId);
  const userId = useSelector((state) => state.auth.user?.uid);
  const tasks = useSelector((state) => state.tasks.items);
  const tasksLoading = useSelector((state) => state.tasks.loading);

  // Documents observer
  useEffect(() => {
    if (!householdId) {
      dispatch(clearDocuments());
      return;
    }
    dispatch(setDocumentsLoading());
    return observeDocuments(
      householdId,
      (items) => dispatch(setDocuments(items)),
      (err) => dispatch(setDocumentsError(err.message)),
    );
  }, [householdId, dispatch]);

  // Tasks observer
  useEffect(() => {
    if (!householdId) {
      dispatch(clearTasks());
      return;
    }
    dispatch(setTasksLoading());
    return observeTasks(
      householdId,
      (items) => dispatch(setTasks(items)),
      (err) => dispatch(setTasksError(err.message)),
    );
  }, [householdId, dispatch]);
  
  // Expenses observer (Finance ledger)
  useEffect(() => {
    if (!householdId) {
      dispatch(clearExpenses());
      return;
    }
    dispatch(setExpensesLoading());
    return observeExpenses(
      householdId,
      (items) => dispatch(setExpenses(items)),
      (err) => dispatch(setExpensesError(err.message)),
    );
  }, [householdId, dispatch]);

  // Meter readings observer (cloud IoT electricity and water meters)
  useEffect(() => {
    if (!householdId) {
      dispatch(clearMeterReadings());
      return;
    }
    dispatch(setMeterReadingsLoading());
    return observeMeterReadings(
      householdId,
      (items) => dispatch(setMeterReadings(items)),
      (err) => dispatch(setMeterReadingsError(err.message)),
    );
  }, [householdId, dispatch]);

  // The chat belongs to one account in one household.
  useEffect(() => {
    dispatch(clearChat());
  }, [userId, householdId, dispatch]);

  // Aqara switches are fetched once per sign-in, so Home can count them. After
  // that only the Smart home reload buttons fetch again. A user without a
  // household cannot open Smart home, so nothing is fetched.
  useEffect(() => {
    dispatch(clearAqara());
    if (userId && householdId) dispatch(loadAqaraSwitches());
  }, [userId, householdId, dispatch]);

  // Member obersver
  useEffect(() => {
    if (!householdId) {
      dispatch(clearMembers());
      return;
    }
    dispatch(setMembersLoading());
    return observeHouseholdMembers(
      householdId,
      (members) => dispatch(setMembers(members)),
      (err) => dispatch(setMembersError(err.message)),
    );
  }, [householdId, dispatch]);

  // Observe the signed-in user's notification inbox.
  useEffect(() => {
    if (!userId) {
      dispatch(clearNotifications());
      return;
    }
    dispatch(setNotificationsLoading());
    return observeNotifications(
      userId,
      (notifications) => dispatch(setNotifications(notifications)),
      (err) => dispatch(setNotificationsError(err.message)),
    );
  }, [userId, dispatch]);

  // Keep this device's alert token and language current.
  const language = i18n.resolvedLanguage || "en";
  useEffect(() => {
    if (!userId) return;
    refreshPush(userId, language).catch((err) => {
      console.error("Could not refresh phone alerts:", err);
    });
  }, [userId, language]);

  // Create a single in-app reminder when one of the user's tasks enters its
  // 24-hour due window. This check runs while the app is open.
  useEffect(() => {
    if (!userId || tasksLoading) return undefined;

    const checkDueSoonTasks = () => {
      const now = Date.now();
      const reminderWindow = 24 * 60 * 60 * 1000;
      const dueSoonTasks = tasks.filter((task) => {
        const dueAt = task.dueDate ? new Date(task.dueDate).getTime() : NaN;
        return (
          task.assignedTo === userId &&
          task.status !== "completed" &&
          Number.isFinite(dueAt) &&
          dueAt >= now &&
          dueAt <= now + reminderWindow
        );
      });

      for (const task of dueSoonTasks) {
        ensureDueSoonNotification(userId, task.id).catch((err) => {
          dispatch(setNotificationsError(err.message));
        });
      }
    };

    checkDueSoonTasks();
    const timer = window.setInterval(checkDueSoonTasks, 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [dispatch, tasks, tasksLoading, userId]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AuthGate />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route element={<HouseholdGate />}>
            <Route path="/tasks" element={<MyTasksPage />} />
            <Route path="/tasks/:taskId" element={<TaskDetailPage />} />
            <Route path="/electricity" element={<MeterPage meter="electricity" />} />
            <Route path="/water" element={<MeterPage meter="water" />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/smart-home" element={<SmartHomePage />} />
            <Route path="/cctv" element={<CctvPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/document/:id" element={<DocumentDetailPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/household-members" element={<HouseholdMembersPage />} />
          </Route>
        </Route>
        <Route element={<AuthGate guest />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        {/* Used signed in (from Profile) or out, so they sit outside both gates. */}
        <Route
          element={
            <Suspense fallback={<AuthLoading />}>
              <Outlet />
            </Suspense>
          }
        >
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/action" element={<AuthActionPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <Provider store={store}>
      <AppContent />
    </Provider>
  );
}

export { App };
