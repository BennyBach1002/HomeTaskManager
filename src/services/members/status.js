// A member's presence, stored as users/{uid}.status = { key, note, updatedAt }.

export const STATUS_NOTE_MAX = 60;

// The picker, the badge and the service all read this table. DESIGN.md keeps red
// and blue for task status, so only Home is tinted.
const PLAIN_BADGE = "badge border-0 bg-base-content/10 text-base-content";

export const MEMBER_STATUSES = {
  home: { labelKey: "status.home", icon: "home", badge: "badge badge-soft badge-success" },
  away: { labelKey: "status.away", icon: "door-exit", badge: PLAIN_BADGE },
  busy: { labelKey: "status.busy", icon: "circle-minus", badge: PLAIN_BADGE },
  sleeping: { labelKey: "status.sleeping", icon: "moon", badge: PLAIN_BADGE },
};

const isStatusKey = (key) => Object.hasOwn(MEMBER_STATUSES, key);

// Stored data to app data. An unknown key counts as no status. updatedAt is in
// milliseconds, or null while the server has not confirmed the write.
export function parseStatus(raw) {
  if (!isStatusKey(raw?.key)) return null;
  return {
    key: raw.key,
    note: typeof raw.note === "string" ? raw.note.trim().slice(0, STATUS_NOTE_MAX) : "",
    updatedAt: raw.updatedAt?.toMillis?.() ?? null,
  };
}

export function validateStatus({ key, note = "" }) {
  if (!isStatusKey(key)) throw new Error("Choose a status.");
  const trimmed = note.trim();
  if (trimmed.length > STATUS_NOTE_MAX) {
    throw new Error(`A note must be ${STATUS_NOTE_MAX} characters or fewer.`);
  }
  return { key, note: trimmed };
}

const MINUTE = 60 * 1000;
const UNITS = [
  ["day", 24 * 60 * MINUTE],
  ["hour", 60 * MINUTE],
  ["minute", MINUTE],
];

// "5 minutes ago". A timestamp ahead of `now` reads as the current minute.
export function formatAge(updatedAt, now, locale) {
  const elapsed = Math.max(0, now - updatedAt);
  const [unit, size] = UNITS.find(([, ms]) => elapsed >= ms) ?? UNITS.at(-1);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    -Math.floor(elapsed / size),
    unit,
  );
}
