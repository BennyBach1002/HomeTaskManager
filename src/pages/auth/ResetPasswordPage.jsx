import { useState } from "react";
import { Link } from "react-router-dom";
import { HiArrowPath, HiOutlineEnvelope, HiPaperAirplane } from "react-icons/hi2";
import { resetPassword } from "../../services/firebase";
import AuthPageLayout from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function ResetPasswordPage() {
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
        "Password reset instructions have been sent to your email.",
      );
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPageLayout
      title="Reset password"
      description="We will email you a link to reset your password."
      footer={
        <Link
          className="text-link login-text-button"
          to="/login"
          aria-disabled={busy}
          onClick={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          Back to log in
        </Link>
      }
    >
      <form className="login-form" onSubmit={handleResetPassword}>
        <label className="login-field">
          <span>Email address</span>
          <span className="login-input-wrap">
            <HiOutlineEnvelope aria-hidden="true" />
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              required
            />
          </span>
        </label>

        {errorMessage && (
          <p className="login-message login-message-error" role="alert">
            {errorMessage}
          </p>
        )}
        {successMessage && (
          <p className="login-message login-message--success" role="status">
            {successMessage}
          </p>
        )}

        <button
          className="primary-button login-button"
          type="submit"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? (
            <HiArrowPath className="login-spinner" aria-hidden="true" />
          ) : (
            <HiPaperAirplane aria-hidden="true" />
          )}
          {busy ? "Please wait…" : "Send reset link"}
        </button>
      </form>
    </AuthPageLayout>
  );
}

export default ResetPasswordPage;
