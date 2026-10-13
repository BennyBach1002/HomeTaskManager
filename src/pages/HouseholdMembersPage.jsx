import { useTranslation } from "../i18n.js";
import { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import TablerIcon from "../components/TablerIcon";
import ErrorScreen from "../components/ErrorScreen";
import { updateHouseholdMemberRole } from "../services/firebase";

function HouseholdMembersPage() {
  const { t } = useTranslation();
  const membersState = useSelector((state) => state.members);
  const user = useSelector((state) => state.auth.user);
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const members = Object.values(membersState.byId).sort((a, b) =>
    (a.displayName || a.email).localeCompare(b.displayName || b.email),
  );
  const canManageRoles = user?.role === "admin";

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
        <h1 className="text-lg font-bold text-base-content">{t("Household members")}</h1>
        <p className="text-sm text-base-content/60">{t("People in your household")}</p>
      </div>
    </div>
  );

  const toggleRole = async (member) => {
    if (!canManageRoles || member.id === user?.uid || updatingId) return;

    setUpdatingId(member.id);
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
          ? t("Firebase denied this role change. Admin access must also be allowed by Firestore security rules.")
          : t("Could not update this member’s role. Please try again."),
      );
    } finally {
      setUpdatingId(null);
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
            <p className="alert alert-soft alert-error m-4 mb-0" role="alert">
              {actionError}
            </p>
          )}
          {membersState.loading ? (
            <p
              className="p-6 text-center text-sm text-base-content/60"
              role="status"
            >{t("Loading household members…")}</p>
          ) : membersState.error ? (
            null
          ) : members.length ? (
            <ul>
              {members.map((member) => {
                const isCurrentUser = member.id === user?.uid;
                const isUpdating = updatingId === member.id;
                const role = member.role === "admin" ? "admin" : "member";

                return (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-4 border-b border-base-content/5 p-4 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-base-content">
                        {member.displayName || t("Home member")}
                      </p>
                      <p className="truncate text-sm text-base-content/60">
                        {member.email || t("No email address")}
                      </p>
                    </div>
                    {canManageRoles && !isCurrentUser && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={role === "admin"}
                        aria-label={t("Change {{name}} role to {{role}}", {
                          name: member.displayName || member.email || t("Member"),
                          role: t(role === "admin" ? "Member" : "Admin"),
                        })}
                        disabled={Boolean(updatingId)}
                        onClick={() => toggleRole(member)}
                        className={`relative inline-flex h-8 w-[5.5rem] shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
                          role === "admin"
                            ? "bg-primary text-primary-content pl-1 pr-8"
                            : "bg-base-300 text-base-content/70 pl-8 pr-1"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute left-1 top-1 size-6 rounded-full bg-base-100 shadow-sm transition-transform motion-reduce:transition-none ${
                            role === "admin"
                              ? "translate-x-14"
                              : "translate-x-0"
                          }`}
                        />
                        <span>
                          {isUpdating
                            ? t("Saving")
                            : role === "admin"
                              ? t("Admin")
                              : t("Member")}
                        </span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-6 text-center text-sm text-base-content/60">{t("No household members found.")}</p>
          )}
        </div>
      </section>
    </AppLayout>
  );
}

export default HouseholdMembersPage;
