import { useTranslation } from "../../i18n.js";
import { useState } from "react";
import { Link } from "react-router-dom";
import TablerIcon from "../../components/TablerIcon";
import { resetPassword } from "../../services/firebase";
import AuthPageLayout from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function ResetPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleResetPassword(event) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      await resetPassword(email.trim());
      setSuccessMessage(
        t("Password reset instructions have been sent to your email."),
      );
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPageLayout
      title={t("Reset password")}
      description={t("We will email you a link to reset your password.")}
      footer={
        <Link
          className="link link-primary font-semibold"
          to="/login"
          aria-disabled={busy}
          onClick={(event) => {
            if (busy) event.preventDefault();
          }}
        >{t("Back to log in")}</Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleResetPassword}>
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
            <TablerIcon icon="send" />
          )}
          {busy ? t("Please wait…") : t("Send reset link")}
        </button>
      </form>
    </AuthPageLayout>
  );
}

export default ResetPasswordPage;
