import { useState } from "react";
import { Link } from "react-router-dom";
import {
  HiArrowPath,
  HiOutlineEnvelope,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiUserPlus,
} from "react-icons/hi2";
import { registerWithEmail } from "../../services/firebase";
import AuthPageLayout from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function RegisterPage() {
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
        "Account created. Ask your household admin to add you to the household.",
      );
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPageLayout
      title="Create an account"
      description="Use your household account credentials"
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
      <form className="login-form" onSubmit={handleRegister}>
        <label className="login-field">
          <span>Display name</span>
          <span className="login-input-wrap">
            <input
              type="text"
              name="displayName"
              autoComplete="name"
              placeholder="Your name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={80}
              disabled={busy}
              required
            />
          </span>
        </label>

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

        <div className="login-field">
          <label className="login-field-label" htmlFor="register-password">
            Password
          </label>
          <span className="login-input-wrap">
            <HiOutlineLockClosed aria-hidden="true" />
            <input
              id="register-password"
              type={passwordVisible ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              placeholder="At least 6 characters"
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              required
            />
            <button
              className="login-password-toggle"
              type="button"
              disabled={busy}
              aria-label={passwordVisible ? "Hide password" : "Show password"}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? (
                <HiOutlineEyeSlash aria-hidden="true" />
              ) : (
                <HiOutlineEye aria-hidden="true" />
              )}
            </button>
          </span>
        </div>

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
            <HiUserPlus aria-hidden="true" />
          )}
          {busy ? "Please wait…" : "Create account"}
        </button>
      </form>
    </AuthPageLayout>
  );
}

export default RegisterPage;
