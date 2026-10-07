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
  getUserProfile,
  observeAuthState,
  observeTasks,
} from "./services/firebase";
import { setAuthError, setAuthLoading, setAuthUser } from "./store/authSlice";
import {
  clearTasks,
  setTasks,
  setTasksError,
  setTasksLoading,
} from "./store/tasksSlice";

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
  // const ran = useRef(false);

  // useEffect(() => {
  //   const unsubscribe = observeAuthState(async (user) => {
  //     if (!user || ran.current) return; // StrictMode and re-auth guard
  //     ran.current = true;

  //     try {
  //       const householdId = await initHousehold({
  //         name: "150-152 Au Co",
  //         address: "150-152 Au Co",
  //       });
  //       console.log("Household ready:", householdId);

  //       const day = 24 * 60 * 60 * 1000;
  //       const dummyTasks = [
  //         {
  //           title: "Clean kitchen counter & dishes",
  //           description: "Wipe down counters and run the dishwasher.",
  //           category: "Cleaning",
  //           status: "in_progress",
  //           assignedTo: user.uid,
  //           dueDate: new Date(Date.now() + 1 * day),
  //         },
  //         {
  //           title: "Take out the trash",
  //           description: "Kitchen and bathroom bins.",
  //           category: "Cleaning",
  //           status: "todo",
  //           assignedTo: user.uid,
  //           dueDate: new Date(Date.now() + 2 * day),
  //         },
  //         {
  //           title: "Buy groceries",
  //           description: "Rice, eggs, vegetables, dish soap.",
  //           category: "Shopping",
  //           status: "todo",
  //           assignedTo: null,
  //           dueDate: new Date(Date.now() + 3 * day),
  //         },
  //         {
  //           title: "Pay electricity bill",
  //           description: "Due at the end of the week.",
  //           category: "Bills",
  //           status: "done",
  //           assignedTo: null,
  //           dueDate: new Date(Date.now() - 1 * day),
  //         },
  //       ];

  //       for (const task of dummyTasks) {
  //         const id = await createTask({
  //           ...task,
  //           householdId,
  //           createdBy: user.uid,
  //         });
  //         console.log("Task created:", id, task.title);
  //       }
  //     } catch (err) {
  //       console.error("Seed failed:", err.code, err.message);
  //     }
  //   });

  //   return unsubscribe;
  // }, []);
  return (
    <Provider store={store}>
      <AppContent />
    </Provider>
  );
}

export default App;
