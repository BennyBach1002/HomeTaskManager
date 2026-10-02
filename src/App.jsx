import { useEffect } from "react";
import { Provider, useSelector } from "react-redux";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import MyTasksPage from "./pages/MyTasksPage";
import TaskDetailPage from "./pages/TaskDetailPage";
import UtilityPage from "./pages/UtilityPage";
import DocumentsPage from "./pages/DocumentsPage";
import DocumentDetailPage from "./pages/DocumentDetailPage";
import ProfilePage from "./pages/ProfilePage";
import LoginPage from "./pages/LoginPage";
import { store } from "./store/store";
import "./App.css";

function AppContent() {
  const theme = useSelector((state) => state.theme.mode);

  useEffect(() => {
    document.body.dataset.theme = theme;
    document.documentElement.style.backgroundColor =
      theme === "dark" ? "#101b2d" : "#fdfefe";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#101b2d" : "#fdfefe");
  }, [theme]);

  return (
    <BrowserRouter>
      <Routes>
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
        <Route path="/login" element={<LoginPage />} />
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
