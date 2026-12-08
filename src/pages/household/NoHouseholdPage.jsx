import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Alert } from "../../components/Alert.jsx";
import { AppLayout } from "../../components/AppLayout.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";
import {
  INVITE_ALREADY_IN_HOUSEHOLD,
  INVITE_EMAIL_UNVERIFIED,
  INVITE_INVALID,
  joinHouseholdWithInvite,
} from "../../services/firebase/index.js";
import { MAX_MEMBERS } from "../../services/firebase/constants.js";
import { joinedHousehold } from "../../store/authSlice.js";

// The join card is in exactly one phase:
//   closed -> editing -> joining -> the household opens
//                                -> invalid | already-member | unverified | denied | failed
// Typing after a failure goes back to editing. A success never sets a phase,
// because HomeRoute swaps this page for HomePage.
function phaseForError(error) {
  if (error?.code === INVITE_INVALID) return "invalid";
  if (error?.code === INVITE_ALREADY_IN_HOUSEHOLD) return "already-member";
  if (error?.code === INVITE_EMAIL_UNVERIFIED) return "unverified";
  // The rules also refuse a join into a household that already has 10 members.
  if (error?.code === "permission-denied") return "denied";
  return "failed";
}

// Home for a signed-in account that no household has added yet.
function NoHouseholdPage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const email = useSelector((state) => state.auth.user?.email);
  const [phase, setPhase] = useState("closed");
  const [code, setCode] = useState("");
  const joining = phase === "joining";

  const closeCard = () => {
    setPhase("closed");
    setCode("");
  };

  const join = async () => {
    setPhase("joining");
    try {
      const householdId = await joinHouseholdWithInvite(code);
      // App.jsx starts the household listeners when householdId changes.
      dispatch(joinedHousehold(householdId));
    } catch (error) {
      setPhase(phaseForError(error));
    }
  };

  const alerts = {
    invalid: {
      type: "error",
      message: t(
        "This code does not work. It may be mistyped, expired or already used. Ask your admin for a new one.",
      ),
    },
    "already-member": {
      type: "info",
      message: t("This account is already in a household. Refresh to open it."),
      action: (
        <button
          type="button"
          className="btn btn-sm btn-info"
          onClick={() => window.location.reload()}
        >
          {t("Refresh")}
        </button>
      ),
    },
    denied: {
      type: "error",
      message: t("limit.joinDenied", { max: MAX_MEMBERS }),
    },
    unverified: {
      type: "warning",
      message: t("Verify your email before joining."),
      action: (
        <Link to="/profile" className="btn btn-sm btn-warning">
          {t("Verify email")}
        </Link>
      ),
    },
    failed: {
      type: "error",
      message: t("Could not join. Check your connection and try again."),
      action: (
        <button type="button" className="btn btn-sm btn-error" onClick={join}>
          {t("Retry")}
        </button>
      ),
    },
  };
  const alert = alerts[phase];

  return (
    // m-auto centers the content without clipping it when it is taller than the screen.
    <AppLayout contentClassName="flex flex-col">
      <div className="m-auto flex w-full max-w-md flex-col gap-4 py-6">
        <section className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary-readable">
            <TablerIcon icon="users" className="size-7" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-base-content">
            {t("You are not in a household yet")}
          </h1>
          <p className="text-sm text-base-content/70">
            {t(
              "Ask an admin of your household for an invitation code. Your tasks, documents and bills show up here after you join.",
            )}
          </p>
          {email && (
            <p className="text-xs break-all text-base-content/60">
              {t("Signed in as {{email}}", { email })}
            </p>
          )}
          {phase === "closed" && (
            <button
              type="button"
              className="btn btn-primary mt-2"
              onClick={() => setPhase("editing")}
            >
              {t("Enter invitation code")}
            </button>
          )}
        </section>

        {phase !== "closed" && (
          <section
            className="card border border-base-content/10 bg-base-100 shadow-sm"
            aria-labelledby="invitation-code-title"
          >
            <form
              className="card-body gap-4 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!joining) join();
              }}
            >
              <h2 id="invitation-code-title" className="card-title text-base">
                {t("Join a household")}
              </h2>
              <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
                <span>{t("Invitation code")}</span>
                <input
                  className="input input-bordered w-full font-mono uppercase tracking-widest"
                  type="text"
                  name="invitationCode"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={32}
                  value={code}
                  readOnly={joining}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setPhase("editing");
                  }}
                  autoFocus
                  required
                />
              </label>
              {alert && (
                <Alert type={alert.type} message={alert.message} action={alert.action} />
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeCard}
                  disabled={joining}
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={joining || !code.trim()}
                >
                  {joining && <TablerIcon icon="loader-2" className="size-4 animate-spin" />}
                  {joining ? t("Joining…") : t("Join")}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </AppLayout>
  );
}

export { NoHouseholdPage };
