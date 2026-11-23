import { Alert } from "../../components/Alert";
import { useTranslation } from "../../i18n.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TablerIcon } from "../../components/TablerIcon";
import { loginWithEmail } from "../../services/firebase";
import { AuthPageLayout } from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

// How long to wait for the app to load the signed-in profile before giving
// the form back to the user.
const SIGN_IN_TIMEOUT_MS = 10000;

function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [waitingForProfile, setWaitingForProfile] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Firebase accepted the password, but the app only counts you as signed in
  // once your profile has loaded. RequireGuest then leaves this page. Until
  // then the button stays pending; this gives the form back if it never does.
  useEffect(() => {
    if (!waitingForProfile) return undefined;
    const timer = window.setTimeout(() => {
      setWaitingForProfile(false);
      setBusy(false);
      setErrorMessage(
        t("Signing in is taking longer than usual. Please try again."),
      );
    }, SIGN_IN_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [waitingForProfile, t]);

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");

    try {
      await loginWithEmail({
        email: email.trim(),
        password,
        rememberMe,
      });
      setWaitingForProfile(true);
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
      setBusy(false);
    }
  }

  function handlePasskeyUnavailable() {
    setErrorMessage(
      t("Passkey sign-in is not configured yet. Use your email and password instead."),
    );
  }

  return (
    <AuthPageLayout
      title={t("Log in")}
      description={t("Use your household account credentials")}
      footer={
        <>{t("New to HomeFlow?")}{t(" ")}
          <Link
            className="link link-primary font-semibold text-primary-readable!"
            to="/register"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
          >{t("Create an account")}</Link>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleLogin}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          <span>{t("Email address")}</span>
          <span className="relative flex items-center">
            <TablerIcon icon="mail" className="pointer-events-none absolute left-3 z-10 size-5 text-base-content/45" />
            <input
              className="input input-bordered w-full pl-10"
              type="email"
              name="email"
              autoComplete="email"
              placeholder={t("name@example.com")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              required
            />
          </span>
        </label>

        <div className="flex flex-col gap-1.5 text-sm font-medium">
          <label htmlFor="login-password">{t("Password")}</label>
          <span className="relative flex items-center">
            <TablerIcon icon="lock" className="pointer-events-none absolute left-3 z-10 size-5 text-base-content/45" />
            <input
              className="input input-bordered w-full py-2 pl-10 pr-12"
              id="login-password"
              type={passwordVisible ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder={t("Enter your password")}
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              required
            />
            <button
              className="btn btn-ghost btn-circle btn-sm absolute right-1"
              type="button"
              disabled={busy}
              aria-label={t(passwordVisible ? "Hide password" : "Show password")}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? (
                <TablerIcon icon="eye-off" />
              ) : (
                <TablerIcon icon="eye" />
              )}
            </button>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-base-content/70">
            <input
              className="checkbox checkbox-primary checkbox-sm"
              type="checkbox"
              checked={rememberMe}
              disabled={busy}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span>{t("Remember me")}</span>
          </label>
          <Link
            className="link link-primary text-sm text-primary-readable!"
            to="/reset-password"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
          >{t("Forgot password?")}</Link>
        </div>

        {errorMessage && (
          <Alert type="error" message={errorMessage} className="py-2" />
        )}

        <button
          className="btn btn-primary w-full"
          type="submit"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? (
            <TablerIcon icon="loader-2" className="size-5 animate-spin" />
          ) : (
            <TablerIcon icon="login" />
          )}
          {busy ? t("Signing in…") : t("Log in")}
        </button>
      </form>

      <div className="divider my-1 text-xs text-base-content/50">
        <span>{t("or continue with")}</span>
      </div>
      <button
        className="btn btn-outline w-full"
        type="button"
        disabled={busy}
        onClick={handlePasskeyUnavailable}
      >
        <TablerIcon icon="fingerprint" />{t("Use device passkey")}</button>
    </AuthPageLayout>
  );
}

export { LoginPage };
