import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { HiArrowLeft, HiPencilSquare, HiChevronRight } from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import { profileSettings } from "../data/dummyData";
import { setTheme } from "../store/themeSlice";
import { signOutUser } from "../services/firebase";

function ProfilePage() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.mode);
  const user = useSelector((state) => state.auth.user);
  const [loading, setLoading] = useState(true);
  const [signOutError, setSignOutError] = useState("");
  const displayName =
    user?.displayName || user?.email?.split("@")[0] || "Home member";
  const initials = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, []);

  const header = (
    <div className="top-bar">
      <div className="header-nav">
        <Link to="/" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        <div>
          <div className="section-title">Profile</div>
          <div className="section-subtitle">Account and app settings</div>
        </div>
      </div>
      <button className="icon-button" type="button" aria-label="Edit profile">
        <HiPencilSquare className="icon-base" />
      </button>
    </div>
  );

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOutUser();
    } catch (error) {
      console.error("Error signing out:", error);
      setSignOutError("Could not log out. Please try again.");
    }
  };
  return (
    <AppLayout header={header} contentClassName="profile-screen">
      {loading ? (
        <SkeletonScreen />
      ) : (
        <>
          <section className="profile-summary card-panel">
            <div className="profile-head-row">
              <div className="avatar avatar-xl">
                {user?.profilePicture ? (
                  <img src={user.profilePicture} alt="Profile" />
                ) : (
                  initials
                )}
              </div>
              <div className="profile-text">
                <div className="profile-name large">{displayName}</div>
                <div className="profile-email">
                  {user?.email || "No email address"}
                </div>
                <div className="profile-role">
                  {user?.emailVerified
                    ? "Email verified"
                    : "Email not verified"}
                </div>
              </div>
            </div>
          </section>

          <section className="profile-settings card-panel">
            <div className="settings-header">
              <div className="section-title small">Theme settings</div>
              <span className="theme-badge">
                {theme === "dark" ? "Dark" : "Light"}
              </span>
            </div>
            <div className="theme-toggle-row">
              <button
                className={`theme-option ${theme === "light" ? "selected" : ""}`}
                type="button"
                onClick={() => dispatch(setTheme("light"))}
              >
                Light
              </button>
              <button
                className={`theme-option ${theme === "dark" ? "selected" : ""}`}
                type="button"
                onClick={() => dispatch(setTheme("dark"))}
              >
                Dark
              </button>
              <button className="theme-option" type="button">
                System
              </button>
            </div>
          </section>

          <section className="settings-list card-panel">
            {signOutError && (
              <p className="login-message login-message-error" role="alert">
                {signOutError}
              </p>
            )}
            {profileSettings.map((item) => (
              <div key={item.id} className="settings-row">
                <div className="settings-copy">
                  <div className="settings-label">{item.label}</div>
                  <div className="settings-meta">{item.meta}</div>
                </div>
                <span className="settings-arrow">
                  <HiChevronRight className="icon-base" />
                </span>
              </div>
            ))}
            <div className="settings-row danger-row">
              <div className="settings-copy">
                <div className="settings-label danger-text">
                  <button onClick={handleSignOut}>Logout</button>
                </div>
              </div>
              <span className="settings-arrow">
                <HiChevronRight className="icon-base" />
              </span>
            </div>
          </section>
        </>
      )}
    </AppLayout>
  );
}

export default ProfilePage;
