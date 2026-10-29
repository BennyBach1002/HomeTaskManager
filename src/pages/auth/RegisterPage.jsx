import { useTranslation } from "../../i18n.js";
import { useState } from "react";
import { Link } from "react-router-dom";
import TablerIcon from "../../components/TablerIcon";
import { registerWithEmail } from "../../services/firebase";
import AuthPageLayout from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function RegisterPage() {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleRegister(event) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      await registerWithEmail({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
      setSuccessMessage(
        t("Account created. Ask your household admin to add you to the household."),
      );
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPageLayout
      title={t("Create an account")}
      description={t("Use your household account credentials")}
      footer={
        <Link
          className="link link-primary font-semibold text-primary-readable!"
          to="/login"
          aria-disabled={busy}
          onClick={(event) => {
            if (busy) event.preventDefault();
          }}
        >{t("Back to log in")}</Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleRegister}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          <span>{t("Display name")}</span>
          <span className="relative flex items-center">
            <input
              className="input input-bordered w-full"
              type="text"
              name="displayName"
              autoComplete="name"
              placeholder={t("Your name")}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={80}
              disabled={busy}
              required
            />
          </span>
        </label>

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
          <label htmlFor="register-password">{t("Password")}</label>
          <span className="relative flex items-center">
            <TablerIcon icon="lock" className="pointer-events-none absolute left-3 z-10 size-5 text-base-content/45" />
            <input
              className="input input-bordered w-full py-2 pl-10 pr-12"
              id="register-password"
              type={passwordVisible ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              placeholder={t("At least 6 characters")}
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

        {errorMessage && (
          <p className="alert alert-soft alert-error py-2 text-sm" role="alert">
            {errorMessage}
          </p>
        )}
        {successMessage && (
          <p className="alert alert-soft alert-success py-2 text-sm" role="status">
            {successMessage}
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
            <TablerIcon icon="user-plus" />
          )}
          {busy ? t("Please wait…") : t("Create account")}
        </button>
      </form>
    </AuthPageLayout>
  );
}

export default RegisterPage;
