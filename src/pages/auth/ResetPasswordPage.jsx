import { Alert } from "../../components/Alert";
import { useTranslation } from "../../i18n.js";
import { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { TablerIcon } from "../../components/TablerIcon";
import { resetPassword } from "../../services/firebase";
import { AuthPageLayout } from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function ResetPasswordPage() {
  const { t } = useTranslation();
  const signedInEmail = useSelector((state) => state.auth.user?.email);
  // Until you type, the field follows the signed-in address, which may load late.
  const [typedEmail, setEmail] = useState(null);
  const email = typedEmail ?? signedInEmail ?? "";
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleResetPassword(event) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const address = email.trim();
      await resetPassword(address);
      // Firebase does not say whether the account exists, so neither do we.
      setSuccessMessage(
        t(
          "If an account exists for {{email}}, we sent it a link to reset the password. Check your spam folder if it does not arrive.",
          { email: address },
        ),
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
          to={signedInEmail ? "/profile" : "/login"}
          aria-disabled={busy}
          onClick={(event) => {
            if (busy) event.preventDefault();
          }}
        >{signedInEmail ? t("Back to profile") : t("Back to log in")}</Link>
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
          <Alert type="error" message={errorMessage} className="py-2" />
        )}
        {successMessage && (
          <Alert type="success" message={successMessage} className="py-2" />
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

export { ResetPasswordPage };
