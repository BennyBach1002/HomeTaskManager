import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  HiArrowPath,
  HiArrowRightOnRectangle,
  HiOutlineEnvelope,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineFingerPrint,
  HiOutlineLockClosed,
} from "react-icons/hi2";
import { loginWithEmail } from "../../services/firebase";
import AuthPageLayout from "./AuthPageLayout";
import { getAuthErrorMessage } from "./authErrorMessages";

function LoginPage() {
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
      "Passkey sign-in is not configured yet. Use your email and password instead.",
    );
  }

  return (
    <AuthPageLayout
      title="Log in"
      description="Use your household account credentials"
      footer={
        <>
          New to HomeFlow?{" "}
          <Link
            className="text-link login-text-button"
            to="/register"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
          >
            Create an account
          </Link>
        </>
      }
    >
      <form className="login-form" onSubmit={handleLogin}>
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
          <label className="login-field-label" htmlFor="login-password">
            Password
          </label>
          <span className="login-input-wrap">
            <HiOutlineLockClosed aria-hidden="true" />
            <input
              id="login-password"
              type={passwordVisible ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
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

        <div className="login-inline-row">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={rememberMe}
              disabled={busy}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span>Remember me</span>
          </label>
          <Link
            className="text-link login-text-button"
            to="/reset-password"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
          >
            Forgot password?
          </Link>
        </div>

        {errorMessage && (
          <p className="login-message login-message-error" role="alert">
            {errorMessage}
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
            <HiArrowRightOnRectangle aria-hidden="true" />
          )}
          {busy ? "Please wait…" : "Log in"}
        </button>
      </form>

      <div className="divider">
        <span>or continue with</span>
      </div>
      <button
        className="secondary-button login-secondary"
        type="button"
        disabled={busy}
        onClick={handlePasskeyUnavailable}
      >
        <HiOutlineFingerPrint aria-hidden="true" />
        Use device passkey
      </button>
    </AuthPageLayout>
  );
}

export default LoginPage;
