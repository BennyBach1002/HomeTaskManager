import { Alert } from "../../components/Alert.jsx";
import { useTranslation } from "../../i18n.js";
import { useState } from "react";
import { useSelector } from "react-redux";
import { selectIsAdmin } from "../../store/authSlice.js";
import { Link } from "react-router-dom";
import { AppLayout } from "../../components/AppLayout.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { ErrorScreen } from "../../components/ErrorScreen.jsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.jsx";
import { HouseholdInvites } from "./HouseholdInvites.jsx";
import {
  removeHouseholdMember,
  updateHouseholdMemberRole,
} from "../../services/firebase/index.js";
import { MAX_MEMBERS } from "../../services/firebase/constants.js";

function HouseholdMembersPage() {
  const { t } = useTranslation();
  const membersState = useSelector((state) => state.members);
  const user = useSelector((state) => state.auth.user);
  // One action at a time on this page: { id, action: "role" | "remove" }.
  const [pending, setPending] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [actionError, setActionError] = useState("");
  const busy = Boolean(pending || removeTarget);
  const nameOf = (member) =>
    member.displayName || member.email || t("Home member");
  const members = Object.values(membersState.byId).sort((a, b) =>
    (a.displayName || a.email).localeCompare(b.displayName || b.email),
  );
  const canManageRoles = useSelector(selectIsAdmin);

  if (!membersState.loading && membersState.error) {
    return (
      <ErrorScreen
        message={t("Could not load household members: {{error}}", {
          error: membersState.error,
        })}
      />
    );
  }

  const header = (
    <div className="flex items-center gap-3 py-2">
      <Link
        to="/profile"
        className="btn btn-circle btn-ghost btn-sm"
        aria-label={t("Back to profile")}
      >
        <TablerIcon icon="arrow-left" className="size-5" />
      </Link>
      <div>
        <h1 className="text-lg font-bold text-base-content">
          {t("Household members")}
        </h1>
        <p className="text-sm text-base-content/60">
          {t("People in your household")}
        </p>
      </div>
    </div>
  );

  const toggleRole = async (member) => {
    if (!canManageRoles || member.id === user?.uid || busy) return;

    setPending({ id: member.id, action: "role" });
    setActionError("");
    try {
      await updateHouseholdMemberRole(
        member.id,
        member.role === "admin" ? "member" : "admin",
      );
    } catch (error) {
      console.error("Could not update household member role:", error);
      setActionError(
        error?.code === "permission-denied"
          ? t(
              "Firebase denied this role change. Admin access must also be allowed by Firestore security rules.",
            )
          : t("Could not update this member’s role. Please try again."),
      );
    } finally {
      setPending(null);
    }
  };

  const removeMember = async () => {
    const member = removeTarget;
    const name = nameOf(member);
    setRemoveTarget(null);
    setPending({ id: member.id, action: "remove" });
    setActionError("");
    try {
      // The row disappears when the members listener sees the change.
      await removeHouseholdMember(user.householdId, member.id);
    } catch (error) {
      console.error("Could not remove household member:", error);
      setActionError(
        error?.code === "permission-denied"
          ? t(
              "Firebase denied removing {{name}}. Firestore security rules must also allow it.",
              { name },
            )
          : t("Could not remove {{name}}. Please try again.", { name }),
      );
    } finally {
      setPending(null);
    }
  };

  return (
    <AppLayout header={header} contentClassName="household-members-screen">
      <section className="card bg-base-100 shadow-sm">
        <div className="card-body gap-0 p-0">
          <div className="border-b border-base-content/10 p-4">
            <h2 className="font-semibold">{t("Members")}</h2>
          </div>
          {actionError && (
            <Alert type="error" message={actionError} className="m-4 mb-0" />
          )}
          {membersState.loading ? (
            <p
              className="p-6 text-center text-sm text-base-content/60"
              role="status"
            >
              {t("Loading household members…")}
            </p>
          ) : membersState.error ? null : members.length ? (
            <ul>
              {members.map((member) => {
                const isCurrentUser = member.id === user?.uid;
                const action = pending?.id === member.id ? pending.action : null;
                const isAdmin = member.role === "admin";

                return (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 border-b border-base-content/5 p-4 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-medium text-base-content">
                          {member.displayName || t("Home member")}
                        </p>
                        {isCurrentUser && (
                          <span className="badge badge-soft badge-primary badge-xs">
                            {t("You")}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm text-base-content/60">
                        {member.email || t("No email address")}
                      </p>
                    </div>

                    {/* FlyonUI Switch Toggle for Admins */}
                    {canManageRoles && !isCurrentUser ? (
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-sm font-medium text-base-content/70">
                          {action === "remove"
                            ? t("Removing…")
                            : action === "role"
                              ? t("Saving...")
                              : isAdmin
                                ? t("Admin")
                                : t("Member")}
                        </span>
                        <input
                          type="checkbox"
                          className="switch switch-primary"
                          checked={isAdmin}
                          disabled={busy}
                          onChange={() => toggleRole(member)}
                          aria-label={t("Change {{name}} role to {{role}}", {
                            name:
                              member.displayName || member.email || t("Member"),
                            role: t(isAdmin ? "Member" : "Admin"),
                          })}
                        />
                        <button
                          type="button"
                          className="btn btn-circle btn-ghost btn-sm text-error"
                          disabled={busy}
                          onClick={() => setRemoveTarget(member)}
                          aria-label={t("Remove {{name}} from the household", {
                            name: nameOf(member),
                          })}
                        >
                          <TablerIcon
                            icon={action === "remove" ? "loader-2" : "user-minus"}
                            className={`size-5 ${action === "remove" ? "animate-spin" : ""}`}
                          />
                        </button>
                      </div>
                    ) : (
                      // FlyonUI Badge for standard members / current user row
                      <span
                        className={`badge badge-soft shrink-0 ${
                          isAdmin ? "badge-primary" : "badge-neutral"
                        }`}
                      >
                        {t(isAdmin ? "Admin" : "Member")}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-6 text-center text-sm text-base-content/60">
              {t("No household members found.")}
            </p>
          )}
        </div>
      </section>
      {canManageRoles &&
        (members.length >= MAX_MEMBERS ? (
          <Alert
            type="warning"
            message={t("limit.members", { max: MAX_MEMBERS })}
            className="mt-3"
          />
        ) : (
          <HouseholdInvites householdId={user.householdId} />
        ))}
      {removeTarget && (
        <ConfirmDialog
          title={t("Remove member?")}
          message={t(
            "Remove {{name}} from the household? After their next reload the app shows them no household data. Tasks assigned to them stay assigned.",
            { name: nameOf(removeTarget) },
          )}
          confirmLabel={t("Remove")}
          onConfirm={removeMember}
          onCancel={() => setRemoveTarget(null)}
        />
      )}
    </AppLayout>
  );
}

export { HouseholdMembersPage };
