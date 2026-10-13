import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "../i18n";
import { signOutUser } from "../services/firebase";
import { setAuthUser } from "../store/authSlice";

function ErrorScreen({ message, onRetry = () => window.location.reload() }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogin() {
    setSigningOut(true);
    setSignOutError("");
    try {
      await signOutUser();
      dispatch(setAuthUser(null));
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Could not sign out while recovering from an error:", error);
      setSignOutError(t("Could not sign out. Please refresh and try again."));
      setSigningOut(false);
    }
  }

  return (
    <main className="grid min-h-dvh w-full place-items-center overflow-x-hidden p-4">
      <section className="card w-full max-w-xl border border-error/20 bg-base-100 shadow-sm">
        <div className="card-body gap-4 p-5 sm:p-6">
          <h1 className="card-title text-error">{t("Something went wrong")}</h1>
          <p
            className="max-w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            role="alert"
          >
            {message}
          </p>
          {signOutError && (
            <p
              className="max-w-full text-sm text-error [overflow-wrap:anywhere]"
              role="alert"
            >
              {signOutError}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" type="button" onClick={onRetry}>
              {t("Refresh")}
            </button>
            <button
              className="btn btn-outline"
              type="button"
              onClick={handleLogin}
              disabled={signingOut}
            >
              {signingOut ? t("Please wait…") : t("Sign out and go to login")}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default ErrorScreen;
