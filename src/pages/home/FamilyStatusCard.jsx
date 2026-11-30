import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Alert } from "../../components/Alert.jsx";
import { useTranslation } from "../../i18n.js";
import { selectIsAdmin } from "../../store/authSlice.js";

// Tiles enter one after another. motion-safe keeps them still under reduced motion.
const TILE_CLASS =
  "flex w-1/3 min-w-0 flex-col items-center gap-1.5 px-1 sm:w-1/5 motion-safe:transition-[opacity,translate] motion-safe:duration-500 motion-safe:starting:translate-y-2 motion-safe:starting:opacity-0";
const STAGGER_MS = 80;

export function FamilyStatusCard() {
  const { t } = useTranslation();
  const { byId, loading, error } = useSelector((state) => state.members);
  const uid = useSelector((state) => state.auth.user?.uid);
  const isAdmin = useSelector(selectIsAdmin);

  const nameOf = (member) =>
    member.displayName || member.email?.split("@")[0] || t("Home member");
  // The signed-in member comes first, then everyone else by name.
  const members = Object.values(byId).sort(
    (a, b) =>
      (b.id === uid) - (a.id === uid) || nameOf(a).localeCompare(nameOf(b)),
  );

  let body;
  if (loading) {
    body = (
      <div
        className="flex justify-center gap-4"
        role="status"
        aria-label={t("Loading")}
        aria-busy="true"
      >
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="skeleton skeleton-animated size-14 rounded-full"
          />
        ))}
      </div>
    );
  } else if (error) {
    body = (
      <Alert
        type="error"
        action={
          // The members listener lives in App, so retrying reloads the page.
          <button
            type="button"
            className="btn btn-sm btn-error"
            onClick={() => window.location.reload()}
          >
            {t("Retry")}
          </button>
        }
      >
        <p className="font-semibold">{t("Could not load your family")}</p>
        <p className="text-sm">{error}</p>
      </Alert>
    );
  } else {
    body = (
      <>
        {members.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-y-3">
            {members.map((member, index) => (
              <li
                key={member.id}
                className={TILE_CLASS}
                style={{ transitionDelay: `${index * STAGGER_MS}ms` }}
              >
                <span className="flex size-14 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-lg font-semibold text-primary-readable">
                  {member.profilePicture ? (
                    <img
                      className="size-full object-cover"
                      src={member.profilePicture}
                      alt=""
                    />
                  ) : (
                    nameOf(member).charAt(0).toUpperCase()
                  )}
                </span>
                <span className="w-full truncate text-center text-sm text-base-content">
                  {nameOf(member)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {members.length <= 1 && (
          <div className="flex flex-col items-center gap-2 text-center">
            <p className="text-sm text-base-content/60">
              {t("Only you so far")}
            </p>
            <Link
              to="/household-members"
              className="btn btn-sm btn-soft btn-primary"
            >
              {isAdmin ? t("Invite someone") : t("View members")}
            </Link>
          </div>
        )}
      </>
    );
  }

  return (
    <section className="card mt-4 bg-base-100 shadow-sm">
      <div className="card-body gap-4 p-4">
        <h2 className="card-title text-base">{t("Family")}</h2>
        {body}
      </div>
    </section>
  );
}
