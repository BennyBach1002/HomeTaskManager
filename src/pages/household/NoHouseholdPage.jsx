import { useState } from "react";
import { useSelector } from "react-redux";
import { Alert } from "../../components/Alert.jsx";
import { AppLayout } from "../../components/AppLayout.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";

// Home for a signed-in account that no household has added yet. Invite codes do not
// exist yet, so a submitted code is never checked and nothing is written.
function NoHouseholdPage() {
  const { t } = useTranslation();
  const email = useSelector((state) => state.auth.user?.email);
  const [cardOpen, setCardOpen] = useState(false);
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const closeCard = () => {
    setCardOpen(false);
    setCode("");
    setSubmitted(false);
  };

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
          {!cardOpen && (
            <button
              type="button"
              className="btn btn-primary mt-2"
              onClick={() => setCardOpen(true)}
            >
              {t("Enter invitation code")}
            </button>
          )}
        </section>

        {cardOpen && (
          <section
            className="card border border-base-content/10 bg-base-100 shadow-sm"
            aria-labelledby="invitation-code-title"
          >
            <form
              className="card-body gap-4 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                setSubmitted(true);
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
                  onChange={(event) => {
                    setCode(event.target.value);
                    setSubmitted(false);
                  }}
                  autoFocus
                  required
                />
              </label>
              {submitted && (
                <Alert
                  type="info"
                  message={t(
                    "Invitation codes are not available yet. Ask your admin to add you to the household.",
                  )}
                />
              )}
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-ghost" onClick={closeCard}>
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!code.trim()}
                >
                  {t("Join")}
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
