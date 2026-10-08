import { lazy, Suspense, useEffect } from "react";
import { Provider, useDispatch, useSelector } from "react-redux";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";
import HomePage from "./pages/HomePage";
import MyTasksPage from "./pages/MyTasksPage";
import TaskDetailPage from "./pages/TaskDetailPage";
import UtilityPage from "./pages/UtilityPage";
import DocumentsPage from "./pages/DocumentsPage";
import DocumentDetailPage from "./pages/DocumentDetailPage";
import ProfilePage from "./pages/ProfilePage";
import { store } from "./store/store";
import "./App.css";
import SkeletonScreen from "./components/SkeletonScreen";
import {
  getAllDocuments,
  getUserProfile,
  observeAuthState,
  observeHouseholdMembers,
  observeTasks,
} from "./services/firebase";
import { setAuthError, setAuthLoading, setAuthUser } from "./store/authSlice";
import {
  clearTasks,
  setTasks,
  setTasksError,
  setTasksLoading,
} from "./store/tasksSlice";
import { clearMembers, setMembers } from "./store/membersSlice";
import {
  setDocuments,
  setDocumentsError,
} from "./store/documentsSlice";

const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));

function AuthLoading() {
  return (
    <div className="auth-loading" role="status" aria-label="Checking sign-in">
      <SkeletonScreen />
    </div>
  );
}

function RequireAuth() {
  const authState = useSelector((state) => state.auth);

  if (authState.status === "loading") {
    return <AuthLoading />;
  }

  if (authState.status === "error") {
    return (
      <div className="auth-error" role="alert">
        Could not verify your sign-in status: {authState.error}
      </div>
    );
  }

  return authState.user ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireGuest() {
  const authState = useSelector((state) => state.auth);

  if (authState.status === "loading") {
    return <AuthLoading />;
  }

  if (authState.status === "error") {
    return (
      <div className="auth-error" role="alert">
        Could not verify your sign-in status: {authState.error}
      </div>
    );
  }

  return authState.user ? <Navigate to="/" replace /> : <Outlet />;
}

function AppContent() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.mode);

  useEffect(() => {
    document.body.dataset.theme = theme;
    document.documentElement.style.backgroundColor =
      theme === "dark" ? "#101b2d" : "#fdfefe";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#101b2d" : "#fdfefe");
  }, [theme]);

  // Auth observer
  useEffect(() => {
    dispatch(setAuthLoading());
    return observeAuthState(
      async (user) => {
        if (!user) {
          dispatch(setAuthUser(null));
          return;
        }
        try {
          //Fetch profile from fire store doc
          const profile = await getUserProfile(user.uid);
          // console.log("User profile:", profile);
          dispatch(
            setAuthUser({
              uid: profile.id,
              email: profile.email,
              displayName: profile.displayName,
              profilePicture: profile.profilePicture,
              emailVerified: profile.emailVerified,
              role: profile?.role ?? "member",
              householdId: profile?.householdId ?? null,
            }),
          );
        } catch (err) {
          dispatch(setAuthError(err.message));
        }
      },
      (err) => dispatch(setAuthError(err.message)),
    );
  }, [dispatch]);
  const householdId = useSelector((state) => state.auth.user?.householdId);
  useEffect(() => {
    let isCurrent = true;
    if (!householdId) {
      dispatch(setDocuments([]));
      return () => {
        isCurrent = false;
      };
    }

    getAllDocuments(householdId)
      .then((items) => {
        if (isCurrent) dispatch(setDocuments(items));
      })
      .catch((err) => {
        if (isCurrent) dispatch(setDocumentsError(err.message));
      });

    return () => {
      isCurrent = false;
    };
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
  // Member obersver
  useEffect(() => {
    if (!householdId) {
      dispatch(clearMembers());
      return;
    }
    return observeHouseholdMembers(
      householdId,
      (members) => dispatch(setMembers(members), console.log(members)),

      console.error,
    );
  }, [householdId, dispatch]);

  
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RequireAuth />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/tasks" element={<MyTasksPage />} />
          <Route path="/tasks/:taskId" element={<TaskDetailPage />} />
          <Route
            path="/electricity"
            element={<UtilityPage kind="electricity" />}
          />
          <Route path="/water" element={<UtilityPage kind="water" />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/document/:id" element={<DocumentDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route element={<RequireGuest />}>
          <Route
            path="/login"
            element={
              <Suspense fallback={<AuthLoading />}>
                <LoginPage />
              </Suspense>
            }
          />
          <Route
            path="/register"
            element={
              <Suspense fallback={<AuthLoading />}>
                <RegisterPage />
              </Suspense>
            }
          />
          <Route
            path="/reset-password"
            element={
              <Suspense fallback={<AuthLoading />}>
                <ResetPasswordPage />
              </Suspense>
            }
          />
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

export default App;
