import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { Alert } from "../../components/Alert";
import { SkeletonScreen } from "../../components/SkeletonScreen";
import { TablerIcon } from "../../components/TablerIcon";
import { useTranslation } from "../../i18n.js";
import {
  applyEmailActionCode,
  confirmNewPassword,
  refreshEmailVerified,
  signOutUser,
  verifyResetCode,
} from "../../services/firebase";
import { setEmailVerified } from "../../store/authSlice";
import { AuthPageLayout } from "./AuthPageLayout";
import { getAuthErrorMessage, isDeadLinkError } from "./authErrorMessages";

// Links that apply with one click, keyed by Firebase's `mode`. They wait for
// the click because mail scanners open links and would use the code up.
const emailActions = {
  verifyEmail: {
    title: "Verify your email",
    description: "Confirm that this email address is yours.",
    button: "Verify email",
    icon: "rosette-check",
    success: "Your email address is verified.",
    next: { to: "/", label: "Continue to the app" },
    refreshesSignedInUser: true,
  },
  recoverEmail: {
    title: "Restore your email",
    description: "Change your account back to its previous email address.",
    button: "Restore email",
    icon: "mail",
    success:
      "Your previous email address is back. Someone else may know your password, so reset it now.",
    next: { to: "/reset-password", label: "Reset password" },
    refreshesSignedInUser: false,
  },
};

function BackToLogin() {
  const { t } = useTranslation();
  return (
    <Link className="link link-primary font-semibold" to="/login">
      {t("Back to log in")}
    </Link>
  );
}

function InvalidLink() {
  const { t } = useTranslation();
  return (
    <AuthPageLayout
      title={t("This link is not valid")}
      description={t("Open the link from the latest email we sent you, or start again.")}
      footer={<BackToLogin />}
    />
  );
}

function PasswordField({ id, label, value, onChange, visible, onToggle, disabled }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <span className="relative flex items-center">
        <TablerIcon icon="lock" className="pointer-events-none absolute left-3 z-10 size-5 text-base-content/45" />
        <input
          className="input input-bordered w-full py-2 pl-10 pr-12"
          id={id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          placeholder={t("At least 6 characters")}
          minLength={6}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          required
        />
        <button
          className="btn btn-ghost btn-circle btn-sm absolute right-1"
          type="button"
          disabled={disabled}
          aria-label={visible ? t("Hide password") : t("Show password")}
          onClick={onToggle}
        >
          <TablerIcon icon={visible ? "eye-off" : "eye"} />
        </button>
      </span>
    </div>
  );
}

// Steps: checking -> form <-> saving -> saved. Checking can end in retry
// (could not reach Firebase) or deadLink (expired or used code).
function ResetPasswordAction({ code }) {
  const { t } = useTranslation();
  const signedInEmail = useSelector((state) => state.auth.user?.email);
  const [state, setState] = useState({ step: "checking" });
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);

  // Checking a code does not use it up, so StrictMode's second run is harmless.
  useEffect(() => {
    let ignore = false;
    verifyResetCode(code).then(
      (email) => {
        if (!ignore) setState({ step: "form", email, error: "" });
      },
      (error) => {
        if (ignore) return;
        setState({
          step: isDeadLinkError(error) ? "deadLink" : "retry",
          error: getAuthErrorMessage(error),
        });
      },
    );
    return () => {
      ignore = true;
    };
  }, [code, attempt]);

  function handleRetry() {
    setState({ step: "checking" });
    setAttempt((count) => count + 1);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { email } = state;
    if (password !== confirmation) {
      setState({ step: "form", email, error: t("The passwords do not match.") });
      return;
    }

    setState({ step: "saving", email });
    try {
      await confirmNewPassword(code, password);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setState(
        isDeadLinkError(error)
          ? { step: "deadLink", error: message }
          : { step: "form", email, error: message },
      );
      return;
    }

    // The old password is gone, so end its session in this browser too.
    if (signedInEmail?.toLowerCase() === email.toLowerCase()) {
      try {
        await signOutUser();
      } catch {
        // The password did change; Firebase also revokes the old session.
      }
    }
    setState({ step: "saved" });
  }

  let content;
  if (state.step === "checking") {
    content = <SkeletonScreen />;
  } else if (state.step === "retry") {
    content = (
      <>
        <Alert type="error" message={state.error} className="py-2" />
        <button className="btn btn-primary w-full" type="button" onClick={handleRetry}>
          <TablerIcon icon="refresh" />
          {t("Retry")}
        </button>
      </>
    );
  } else if (state.step === "deadLink") {
    content = (
      <>
        <Alert type="error" message={state.error} className="py-2" />
        <Link className="btn btn-primary w-full" to="/reset-password">
          <TablerIcon icon="send" />
          {t("Request a new link")}
        </Link>
      </>
    );
  } else if (state.step === "saved") {
    content = (
      <>
        <Alert
          type="success"
          message={t("Your password has been changed. Log in with your new password.")}
          className="py-2"
        />
        <Link className="btn btn-primary w-full" to="/login">
          <TablerIcon icon="login" />
          {t("Log in")}
        </Link>
      </>
    );
  } else {
    const saving = state.step === "saving";
    content = (
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <PasswordField
          id="new-password"
          label={t("New password")}
          value={password}
          onChange={setPassword}
          visible={visible}
          onToggle={() => setVisible((shown) => !shown)}
          disabled={saving}
        />
        <PasswordField
          id="confirm-password"
          label={t("Confirm password")}
          value={confirmation}
          onChange={setConfirmation}
          visible={visible}
          onToggle={() => setVisible((shown) => !shown)}
          disabled={saving}
        />
        {state.error && <Alert type="error" message={state.error} className="py-2" />}
        <button className="btn btn-primary w-full" type="submit" disabled={saving} aria-busy={saving}>
          {saving ? (
            <TablerIcon icon="loader-2" className="size-5 animate-spin" />
          ) : (
            <TablerIcon icon="lock" />
          )}
          {saving ? t("Saving…") : t("Save new password")}
        </button>
      </form>
    );
  }

  return (
    <AuthPageLayout
      title={t("Choose a new password")}
      description={
        state.email
          ? t("Choose a new password for {{email}}.", { email: state.email })
          : t("Choose a new password for your account.")
      }
      footer={state.step === "saved" ? null : <BackToLogin />}
    >
      {content}
    </AuthPageLayout>
  );
}

// Steps: confirm -> applying -> applied. A failure goes back to confirm with
// the error, or to deadLink when the code can never work.
function EmailAction({ action, code }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const signedIn = useSelector((state) => Boolean(state.auth.user));
  const [state, setState] = useState({ step: "confirm", error: "" });

  async function handleApply() {
    setState({ step: "applying" });
    try {
      await applyEmailActionCode(code);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setState({ step: isDeadLinkError(error) ? "deadLink" : "confirm", error: message });
      return;
    }
    setState({ step: "applied" });

    if (action.refreshesSignedInUser && signedIn) {
      try {
        dispatch(setEmailVerified(await refreshEmailVerified()));
      } catch {
        // The link worked. Profile can check again later.
      }
    }
  }

  let content;
  if (state.step === "applied") {
    content = (
      <>
        <Alert type="success" message={t(action.success)} className="py-2" />
        <Link className="btn btn-primary w-full" to={action.next.to}>
          {t(action.next.label)}
        </Link>
      </>
    );
  } else if (state.step === "deadLink") {
    content = <Alert type="error" message={state.error} className="py-2" />;
  } else {
    const applying = state.step === "applying";
    content = (
      <>
        {state.error && <Alert type="error" message={state.error} className="py-2" />}
        <button
          className="btn btn-primary w-full"
          type="button"
          onClick={handleApply}
          disabled={applying}
          aria-busy={applying}
        >
          {applying ? (
            <TablerIcon icon="loader-2" className="size-5 animate-spin" />
          ) : (
            <TablerIcon icon={action.icon} />
          )}
          {applying ? t("Please wait…") : t(action.button)}
        </button>
      </>
    );
  }

  return (
    <AuthPageLayout
      title={t(action.title)}
      description={t(action.description)}
      footer={<BackToLogin />}
    >
      {content}
    </AuthPageLayout>
  );
}

// Firebase email links land here: /auth/action?mode=...&oobCode=...
function AuthActionPage() {
  const [params] = useSearchParams();
  const mode = params.get("mode");
  const code = params.get("oobCode");

  if (!code) return <InvalidLink />;
  if (mode === "resetPassword") return <ResetPasswordAction key={code} code={code} />;
  if (Object.hasOwn(emailActions, mode)) {
    return <EmailAction key={code} action={emailActions[mode]} code={code} />;
  }
  return <InvalidLink />;
}

export { AuthActionPage };
