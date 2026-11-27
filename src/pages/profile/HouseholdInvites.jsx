import { useState } from "react";
import { Alert } from "../../components/Alert.jsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useHouseholdInvites } from "../../hooks/useHouseholdInvites.js";
import { getLocale, useTranslation } from "../../i18n.js";
import {
  cancelInvite,
  createInvite,
  formatInviteCode,
} from "../../services/firebase/index.js";

const formatExpiry = (iso) =>
  new Intl.DateTimeFormat(getLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

// Admin-only section of the members page: create, share and cancel invitation codes.
// The page decides who sees it. Nothing in Firestore stops a member doing the same.
function HouseholdInvites({ householdId }) {
  const { t } = useTranslation();
  const invites = useHouseholdInvites(householdId);
  // The code just created, shown large so it can be read out: { code, expiresAt, copied }.
  const [created, setCreated] = useState(null);
  // One write at a time: "create", or the code being cancelled.
  const [pending, setPending] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionError, setActionError] = useState("");
  const canShare = typeof navigator.share === "function";

  const invite = async () => {
    setPending("create");
    setActionError("");
    try {
      setCreated({ ...(await createInvite(householdId)), copied: false });
    } catch (error) {
      setActionError(
        error?.code === "permission-denied"
          ? t("Firebase denied creating the code. Firestore security rules must also allow it.")
          : t("Could not create an invitation code. Please try again."),
      );
    } finally {
      setPending(null);
    }
  };

  const copy = async () => {
    setActionError("");
    try {
      await navigator.clipboard.writeText(formatInviteCode(created.code));
      setCreated((current) => current && { ...current, copied: true });
    } catch {
      // No clipboard on plain http, or the browser refused.
      setActionError(t("Could not copy the code. Select it and copy it yourself."));
    }
  };

  const share = async () => {
    setActionError("");
    try {
      await navigator.share({
        text: t(
          "Join our household in HomeManager. Sign in at {{url}} and enter the invitation code {{code}}.",
          { url: window.location.origin, code: formatInviteCode(created.code) },
        ),
      });
    } catch (error) {
      // AbortError means the person closed the share sheet.
      if (error?.name !== "AbortError") {
        setActionError(t("Could not share the code. Copy it instead."));
      }
    }
  };

  const cancel = async () => {
    const code = cancelTarget;
    setCancelTarget(null);
    setPending(code);
    setActionError("");
    try {
      // The row disappears when the invites listener sees the change.
      await cancelInvite(code);
      setCreated((current) => (current?.code === code ? null : current));
    } catch (error) {
      setActionError(
        error?.code === "permission-denied"
          ? t("Firebase denied cancelling the code. Firestore security rules must also allow it.")
          : t("Could not cancel the code. Please try again."),
      );
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="card mt-4 bg-base-100 shadow-sm">
      <div className="card-body gap-0 p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-content/10 p-4">
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="font-semibold">{t("Invitations")}</h2>
            <p className="text-sm text-base-content/60">
              {t("A code lets one person join. It stops working after 48 hours.")}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={Boolean(pending)}
            onClick={invite}
          >
            <TablerIcon
              icon={pending === "create" ? "loader-2" : "user-plus"}
              className={`size-4 ${pending === "create" ? "animate-spin" : ""}`}
            />
            {pending === "create" ? t("Creating…") : t("Invite someone")}
          </button>
        </div>

        {actionError && <Alert type="error" message={actionError} className="m-4 mb-0" />}

        {created && (
          <div className="m-4 mb-0 flex flex-col gap-2 rounded-box border border-primary/30 bg-primary/5 p-4">
            <p className="text-sm text-base-content/70">
              {t("Give this code to the person you are inviting.")}
            </p>
            <p className="select-all break-all font-mono text-2xl font-bold tracking-widest text-base-content">
              {formatInviteCode(created.code)}
            </p>
            <p className="text-xs text-base-content/60">
              {t("Expires {{time}}", { time: formatExpiry(created.expiresAt) })}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
                <TablerIcon icon={created.copied ? "check" : "copy"} className="size-4" />
                {created.copied ? t("Copied") : t("Copy")}
              </button>
              {canShare && (
                <button type="button" className="btn btn-outline btn-sm" onClick={share}>
                  <TablerIcon icon="share" className="size-4" />
                  {t("Share")}
                </button>
              )}
            </div>
          </div>
        )}

        {invites.status === "loading" ? (
          <div
            className="flex flex-col gap-2 p-4"
            role="status"
            aria-label={t("Loading invitations")}
            aria-busy="true"
          >
            <div className="skeleton skeleton-animated h-12 w-full rounded-xl" />
            <div className="skeleton skeleton-animated h-12 w-4/5 rounded-xl" />
          </div>
        ) : invites.status === "error" ? (
          <Alert
            type="error"
            className="m-4"
            message={t("Could not load invitations: {{error}}", {
              error: invites.error?.message ?? "",
            })}
            action={
              <button type="button" className="btn btn-error btn-sm" onClick={invites.retry}>
                {t("Retry")}
              </button>
            }
          />
        ) : invites.invites.length ? (
          <ul className="mt-2">
            {invites.invites.map(({ code, expiresAt }) => (
              <li
                key={code}
                className="flex items-center justify-between gap-3 border-b border-base-content/5 p-4 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="font-mono font-semibold tracking-wider text-base-content">
                    {formatInviteCode(code)}
                  </p>
                  <p className="text-sm text-base-content/60">
                    {t("Expires {{time}}", { time: formatExpiry(expiresAt) })}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0 text-error"
                  disabled={Boolean(pending)}
                  onClick={() => setCancelTarget(code)}
                  aria-label={t("Cancel code {{code}}", { code: formatInviteCode(code) })}
                >
                  <TablerIcon
                    icon={pending === code ? "loader-2" : "x"}
                    className={`size-4 ${pending === code ? "animate-spin" : ""}`}
                  />
                  {t("Cancel")}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-base-content/60">
            {t(
              "No open codes. Used, cancelled and expired codes are not listed. Create one with Invite someone.",
            )}
          </p>
        )}
      </div>
      {cancelTarget && (
        <ConfirmDialog
          title={t("Cancel this code?")}
          message={t("{{code}} stops working at once. Nobody can join with it after that.", {
            code: formatInviteCode(cancelTarget),
          })}
          confirmLabel={t("Cancel code")}
          cancelLabel={t("Keep code")}
          onConfirm={cancel}
          onCancel={() => setCancelTarget(null)}
        />
      )}
    </section>
  );
}

export { HouseholdInvites };
