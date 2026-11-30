import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Alert } from "../../components/Alert.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { getLocale, useTranslation } from "../../i18n.js";
import { updateMyStatus } from "../../services/firebase";
import { formatAge, MEMBER_STATUSES } from "../../services/members/status.js";
import { selectIsAdmin } from "../../store/authSlice.js";
import { StatusDialog } from "./StatusDialog.jsx";

// A row that snaps card by card. The padding keeps a lifted card and its shadow
// from being clipped. The scrollbar is a 4px pill; the standard properties would
// override it in Chrome, so only browsers without the pseudo-element get them.
const CAROUSEL_CLASS =
  "flex snap-x snap-mandatory justify-center-safe gap-4 rounded-2xl focus-visible:outline-1 focus-visible:outline-primary/40 overflow-x-auto overscroll-x-contain scroll-px-1 px-1 pt-1 pb-3 [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-base-content/20 not-supports-[selector(::-webkit-scrollbar)]:[scrollbar-width:thin]";
// Tiles enter one after another. motion-safe keeps them still under reduced motion.
const TILE_CLASS =
  "w-34 shrink-0 snap-start motion-safe:transition-[opacity,translate] motion-safe:duration-500 motion-safe:starting:translate-y-2 motion-safe:starting:opacity-0";
const STAGGER_MS = 80;
const TILE_BODY_CLASS =
  "flex h-full w-full min-w-0 flex-col items-center gap-2 rounded-2xl border border-base-content/10 px-3 py-4 text-center";
const OWN_TILE_CLASS =
  "group cursor-pointer hover:border-primary/40 hover:bg-base-200/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary motion-safe:transition-[translate,scale,box-shadow,background-color,border-color] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-97";

// Spans only, because the signed-in member's tile is a button.
function MemberTile({ member, name, now }) {
  const { t } = useTranslation();
  const { status } = member;
  const meta = status && MEMBER_STATUSES[status.key];

  return (
    <>
      <span className="relative motion-safe:transition-[scale] motion-safe:duration-200 motion-safe:group-hover:scale-105">
        {status?.key === "home" && (
          <span
            aria-hidden="true"
            className="absolute -inset-1 rounded-full ring-2 ring-success/60 motion-safe:animate-pulse"
          />
        )}
        <span className="flex size-14 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-lg font-semibold text-primary-readable">
          {member.profilePicture ? (
            <img
              className="size-full object-cover"
              src={member.profilePicture}
              alt=""
            />
          ) : (
            name.charAt(0).toUpperCase()
          )}
        </span>
      </span>
      <span className="w-full truncate text-sm text-base-content">{name}</span>
      {meta ? (
        <>
          {/* A new key remounts the badge, so a changed status pops in. */}
          <span
            key={status.key}
            className={`${meta.badge} max-w-full gap-1 motion-safe:transition-[opacity,scale] motion-safe:duration-300 motion-safe:starting:scale-75 motion-safe:starting:opacity-0`}
          >
            <TablerIcon icon={meta.icon} className="size-3.5" />
            <span className="truncate">{t(meta.labelKey)}</span>
          </span>
          {status.note && (
            <span className="line-clamp-2 w-full text-xs break-words text-base-content">
              {status.note}
            </span>
          )}
          <span className="text-xs text-base-content/60">
            {status.updatedAt == null
              ? t("Not synced yet")
              : formatAge(status.updatedAt, now, getLocale())}
          </span>
        </>
      ) : (
        <span className="text-xs text-base-content/60">{t("No status yet")}</span>
      )}
    </>
  );
}

export function FamilyStatusCard() {
  const { t } = useTranslation();
  const { byId, loading, error } = useSelector((state) => state.members);
  const uid = useSelector((state) => state.auth.user?.uid);
  const isAdmin = useSelector(selectIsAdmin);
  const [picking, setPicking] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Status ages are relative, so the clock ticks once a minute.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  // The dialog closes at once: Firestore shows the write locally, and rolls it
  // back if the server rejects it.
  const save = (status) => {
    setPicking(false);
    setSaveFailed(false);
    updateMyStatus(status).catch((err) => {
      console.error("Could not save your status:", err);
      setSaveFailed(true);
    });
  };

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
      // The same width and gaps as the member cards, so nothing jumps on load.
      <div
        className="flex justify-center-safe gap-4 overflow-hidden px-1 pt-1 pb-3"
        role="status"
        aria-label={t("Loading")}
        aria-busy="true"
      >
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="skeleton skeleton-animated h-48 w-34 shrink-0 rounded-2xl"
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
          /* Focusable, so the keyboard can scroll to cards that are off screen. */
          <ul
            className={CAROUSEL_CLASS}
            tabIndex={0}
            aria-label={t("Family status")}
          >
            {members.map((member, index) => {
              const tile = (
                <MemberTile member={member} name={nameOf(member)} now={now} />
              );
              return (
                <li
                  key={member.id}
                  className={TILE_CLASS}
                  style={{ transitionDelay: `${index * STAGGER_MS}ms` }}
                >
                  {member.id === uid ? (
                    <button
                      type="button"
                      className={`${TILE_BODY_CLASS} ${OWN_TILE_CLASS}`}
                      onClick={() => setPicking(true)}
                    >
                      {tile}
                      <span className="text-xs font-semibold text-primary-readable">
                        {t("Set your status")}
                      </span>
                    </button>
                  ) : (
                    <span className={TILE_BODY_CLASS}>{tile}</span>
                  )}
                </li>
              );
            })}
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
        <h2 className="card-title text-base">{t("Family status")}</h2>
        {saveFailed && (
          <Alert
            type="error"
            message={t("Could not save your status. Please try again.")}
          />
        )}
        {body}
        {picking && (
          <StatusDialog
            status={byId[uid]?.status}
            onSave={save}
            onClose={() => setPicking(false)}
          />
        )}
      </div>
    </section>
  );
}
