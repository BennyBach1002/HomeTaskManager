import { useTranslation } from "../../i18n.js";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
// --- HEIC CONVERSION IMPORT ---
import heic2any from "heic2any";
// ------------------------------
import i18n from "../../i18n.js";
import AppLayout from "../../components/AppLayout.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import { setTheme } from "../../store/themeSlice.js";
import { setAuthUser } from "../../store/authSlice.js";
import { signOutUser, uploadProfilePicture } from "../../services/firebase/index.js";

const themeOptions = [
  {
    id: "light",
    label: "Light",
    description: "Bright and clear",
    icon: "sun",
    colors: ["bg-white", "bg-slate-100", "bg-violet-500"],
  },
  {
    id: "black",
    label: "Black",
    description: "Dark and focused",
    icon: "moon",
    colors: ["bg-neutral-950", "bg-neutral-800", "bg-violet-500"],
  },
  {
    id: "dark",
    label: "Dark",
    description: "Classic clean dark mode",
    icon: "moon-stars",
    colors: ["bg-gray-900", "bg-gray-800", "bg-indigo-500"],
  },
  {
    id: "ghibli",
    label: "Ghibli",
    description: "Soft, storybook colors",
    icon: "sparkles",
    colors: ["bg-[#f7f3e8]", "bg-[#dce9da]", "bg-[#669477]"],
  },
  {
    id: "spotify",
    label: "Spotify",
    description: "Vibrant dark with green accents",
    icon: "headphones",
    colors: ["bg-[#121212]", "bg-[#181818]", "bg-[#1db954]"],
  },
  {
    id: "valorant",
    label: "Valorant",
    description: "Tactical dark with red highlights",
    icon: "sword",
    colors: ["bg-[#0f1923]", "bg-[#1b2733]", "bg-[#ff4655]"],
  },
];

function ProfilePage() {
  const { t } = useTranslation();
  const language = ["vi", "zh-CN"].includes(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : "en";
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.mode);
  const user = useSelector((state) => state.auth.user);
  const [loading, setLoading] = useState(true);
  const [signOutError, setSignOutError] = useState("");
  const [pictureError, setPictureError] = useState("");
  const [pictureUploading, setPictureUploading] = useState(false);
  const pictureInputRef = useRef(null);
  const displayName =
    user?.displayName || user?.email?.split("@")[0] || t("Home member");
  const initials = displayName.charAt(0).toUpperCase();

  const profileSettings = [
    {
      id: "family",
      label: t("Household members"),
      meta: t("Roles and access"),
      destination: "/household-members",
    },
    {
      id: "notifications",
      label: t("Notifications"),
      meta: t("Task, bill, and home alerts"),
      destination: "/notifications",
    },
  ];

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, []);

  const header = (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-ghost btn-sm"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <div className="text-lg font-bold text-base-content">
            {t("Profile")}
          </div>
          <div className="text-sm text-base-content/60">
            {t("Account and app settings")}
          </div>
        </div>
      </div>
    </div>
  );

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOutUser();
    } catch (error) {
      console.error("Error signing out:", error);
      setSignOutError(t("Could not log out. Please try again."));
    }
  };

  const handlePictureChange = async (event) => {
    let file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setPictureError("");
    setPictureUploading(true);

    try {
      const isHeic =
        file.type === "image/heic" ||
        file.type === "image/heif" ||
        file.name.toLowerCase().endsWith(".heic") ||
        file.name.toLowerCase().endsWith(".heif");

      if (isHeic) {
        const convertedBlob = await heic2any({
          blob: file,
          toType: "image/jpeg",
          quality: 0.8,
        });

        const singleBlob = Array.isArray(convertedBlob)
          ? convertedBlob[0]
          : convertedBlob;

        file = new File(
          [singleBlob],
          file.name.replace(/\.(heic|heif)$/i, ".jpg"),
          { type: "image/jpeg" },
        );
      }

      const profilePicture = await uploadProfilePicture(file);
      dispatch(setAuthUser({ ...user, profilePicture }));
    } catch (error) {
      console.error("Could not update profile picture:", error);
      setPictureError(
        error?.code === "storage/unauthorized"
          ? t("You are not allowed to upload this profile picture.")
          : t("Could not update your profile picture. Please try again."),
      );
    } finally {
      setPictureUploading(false);
    }
  };

  return (
    <AppLayout header={header} contentClassName="profile-screen">
      {loading ? (
        <SkeletonScreen />
      ) : (
        <div className="flex flex-col gap-4 pb-4">
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body flex-row items-center gap-4 p-4">
              <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-2xl font-semibold text-primary">
                {user?.profilePicture ? (
                  <img
                    className="size-full object-cover"
                    src={user.profilePicture}
                    alt={t("Profile")}
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold text-base-content">
                  {displayName}
                </h1>
                <p className="truncate text-sm text-base-content/70">
                  {user?.email || t("No email address")}
                </p>
                <span
                  className={`badge badge-soft badge-sm mt-2 ${user?.emailVerified ? "badge-success" : "badge-warning"}`}
                >
                  {user?.emailVerified
                    ? t("Email verified")
                    : t("Email not verified")}
                </span>
              </div>
              <input
                ref={pictureInputRef}
                className="sr-only"
                type="file"
                accept="image/*,.heic,.heif"
                aria-label={t("Choose a profile picture")}
                onChange={handlePictureChange}
              />
              <button
                className="btn btn-outline btn-sm ml-auto shrink-0"
                type="button"
                onClick={() => pictureInputRef.current?.click()}
                disabled={pictureUploading}
              >
                {pictureUploading ? t("Uploading...") : t("Update photo")}
              </button>
            </div>
            {pictureError && (
              <p className="px-4 pb-4 text-sm text-error" role="alert">
                {pictureError}
              </p>
            )}
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-4 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="card-title text-base">{t("Appearance")}</h2>
                  <p className="text-sm text-base-content/60">
                    {t("Choose a theme for the app")}
                  </p>
                </div>
                <span className="badge badge-soft badge-primary">
                  {t(
                    themeOptions.find((option) => option.id === theme)?.label ??
                      "Black",
                  )}
                </span>
              </div>

              {/* Mobile View: Dropdown Selection */}
              <div className="block sm:hidden">
                <select
                  className="select select-bordered w-full"
                  value={theme}
                  onChange={(event) => dispatch(setTheme(event.target.value))}
                  aria-label={t("App theme")}
                >
                  {themeOptions.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tablet & Desktop View: Grid Selection Cards */}
              <div
                className="hidden sm:grid grid-cols-1 gap-3 sm:grid-cols-3"
                role="group"
                aria-label={t("App theme")}
              >
                {themeOptions.map(
                  ({ id, label, description, icon, colors }) => {
                    const selected = theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`flex min-w-0 flex-col gap-3 rounded-2xl border p-3 text-left transition hover:border-primary/50 hover:bg-base-200/50 focus-visible:outline-2 focus-visible:outline-primary ${selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-base-content/15"}`}
                        aria-pressed={selected}
                        onClick={() => dispatch(setTheme(id))}
                      >
                        <span className="flex w-full items-center gap-1.5">
                          {colors.map((color, index) => (
                            <span
                              key={`${id}-${index}`}
                              className={`h-8 flex-1 rounded-lg border border-base-content/10 ${color}`}
                            />
                          ))}
                        </span>
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <TablerIcon
                              icon={icon}
                              className="size-4 text-primary"
                            />
                            <span className="min-w-0">
                              <span className="block font-semibold text-base-content">
                                {t(label)}
                              </span>
                              <span className="block text-xs text-base-content/60">
                                {t(description)}
                              </span>
                            </span>
                          </span>
                          {selected && (
                            <TablerIcon
                              icon="check"
                              className="size-5 text-primary"
                              aria-label={t("Selected")}
                            />
                          )}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-3 p-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
                <span>{t("Language")}</span>
                <select
                  className="select select-bordered w-full"
                  value={language}
                  onChange={(event) => {
                    i18n.changeLanguage(event.target.value);
                  }}
                >
                  <option value="en">English</option>
                  <option value="vi">Tiếng Việt</option>
                  <option value="zh-CN">简体中文</option>
                </select>
              </label>
            </div>
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-0 p-2">
              {signOutError && (
                <p
                  className="alert alert-soft alert-error mb-2 text-sm"
                  role="alert"
                >
                  {signOutError}
                </p>
              )}
              {profileSettings.map((item) => (
                <Link
                  key={item.id}
                  to={item.destination}
                  className="flex items-center justify-between gap-3 rounded-xl p-3 no-underline transition hover:bg-base-200/60"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-base-content">
                      {item.label}
                    </div>
                    <div className="truncate text-sm text-base-content/60">
                      {item.meta}
                    </div>
                  </div>
                  <TablerIcon
                    icon="chevron-right"
                    className="size-5 text-base-content/40"
                  />
                </Link>
              ))}
              <button
                className="flex items-center justify-between gap-3 rounded-xl p-3 text-left transition hover:bg-error/10"
                type="button"
                onClick={handleSignOut}
              >
                <span className="font-semibold text-error">{t("Logout")}</span>
                <TablerIcon
                  icon="chevron-right"
                  className="size-5 text-error/60"
                />
              </button>
            </div>
          </section>
        </div>
      )}
    </AppLayout>
  );
}

export default ProfilePage;
