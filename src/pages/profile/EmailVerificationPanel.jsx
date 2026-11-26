import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Alert } from "../../components/Alert.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";
import {
  refreshEmailVerified,
  sendVerificationEmail,
} from "../../services/firebase/index.js";
import { setEmailVerified } from "../../store/authSlice.js";
import { getAuthErrorMessage } from "../auth/authErrorMessages.js";

// Lets an unverified user send the verification email and check the result.
// Steps: idle, sending, sent, checking, notYet, failed. One at a time, so the
// panel shows at most one message.
function EmailVerificationPanel() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const [state, setState] = useState({ step: "idle" });

  if (!user || user.emailVerified) return null;

  const sending = state.step === "sending";
  const checking = state.step === "checking";

  async function handleSend() {
    setState({ step: "sending" });
    try {
      await sendVerificationEmail();
      setState({ step: "sent" });
    } catch (error) {
      setState({ step: "failed", error: getAuthErrorMessage(error) });
    }
  }

  async function handleCheck() {
    setState({ step: "checking" });
    try {
      const verified = await refreshEmailVerified();
      // Verified hides this panel, so there is no message to set.
      if (verified) dispatch(setEmailVerified(true));
      else setState({ step: "notYet" });
    } catch (error) {
      setState({ step: "failed", error: getAuthErrorMessage(error) });
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-base-content/10 p-4">
      <p className="text-sm text-base-content/70">
        {t("Verify your email address so you can always get back into your account.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn btn-primary btn-sm"
          type="button"
          onClick={handleSend}
          disabled={sending || checking}
          aria-busy={sending}
        >
          <TablerIcon
            icon={sending ? "loader-2" : "send"}
            className={sending ? "size-4 animate-spin" : "size-4"}
          />
          {sending ? t("Sending…") : t("Send verification email")}
        </button>
        <button
          className="btn btn-outline btn-sm"
          type="button"
          onClick={handleCheck}
          disabled={sending || checking}
          aria-busy={checking}
        >
          <TablerIcon
            icon={checking ? "loader-2" : "refresh"}
            className={checking ? "size-4 animate-spin" : "size-4"}
          />
          {checking ? t("Checking…") : t("I've verified, check again")}
        </button>
      </div>
      {state.step === "sent" && (
        <Alert
          type="success"
          message={t(
            "We sent a verification link to {{email}}. Check your spam folder if it does not arrive.",
            { email: user.email },
          )}
          className="py-2"
        />
      )}
      {state.step === "notYet" && (
        <Alert
          type="warning"
          message={t("Your email is not verified yet. Open the link in the email, then check again.")}
          className="py-2"
        />
      )}
      {state.step === "failed" && (
        <Alert type="error" message={state.error} className="py-2" />
      )}
    </div>
  );
}

export { EmailVerificationPanel };
