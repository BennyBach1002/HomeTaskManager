import { useTranslation } from "../../i18n.js";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TablerIcon from "../../components/TablerIcon";
import { loginWithEmail } from "../../services/firebase";
import AuthPageLayout from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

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
      navigate("/", { replace: true });
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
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
            className="link link-primary font-semibold"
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
            <TablerIcon icon="mail" className="pointer-events-none absolute left-3 size-5 text-base-content/45" />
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
            <TablerIcon icon="lock" className="pointer-events-none absolute left-3 size-5 text-base-content/45" />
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
            className="link link-primary text-sm"
            to="/reset-password"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
          >{t("Forgot password?")}</Link>
        </div>

        {errorMessage && (
          <p className="alert alert-soft alert-error py-2 text-sm" role="alert">
            {errorMessage}
          </p>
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
          {busy ? t("Please wait…") : t("Log in")}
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

export default LoginPage;
