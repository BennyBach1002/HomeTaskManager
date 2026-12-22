// Sets a member's status from their phone's home automation and tells the rest
// of the household. No Firebase imports, so the app's test runner can load it.
// The Admin SDK skips src/firebase.rule: the uid must come only from the key.
import { createHash } from "node:crypto";
import { ping } from "./push.js";

// Only this folder is deployed, so these are copied from ROUTINES. A test keeps
// the statuses the same. `from` lists what an event may change: a phone rejoins
// Wi-Fi many times a day, and that must not wake someone marked Sleeping.
export const EVENTS = {
  arrive: { status: "home", from: [null, "away"], type: "member_home" },
  leave: { status: "away", from: [null, "home", "busy", "sleeping"], type: "member_left" },
};

// "<sha256 of key>:<uid>,..." to a map from hash to uid.
function parseKeys(keys) {
  return new Map(
    String(keys ?? "")
      .split(",")
      .map((entry) => entry.split(":").map((part) => part.trim()))
      .filter(([hash, uid]) => hash && uid),
  );
}

export async function handlePresence({ db, messaging, keys, method, authorization, body }) {
  const reply = (code, data) => ({ code, data });
  if (method !== "POST") return reply(405, { error: "method-not-allowed" });

  const users = parseKeys(keys);
  if (users.size === 0) return reply(503, { error: "not-configured" });

  const key = /^Bearer (.+)$/.exec(authorization ?? "")?.[1].trim();
  const uid = key && users.get(createHash("sha256").update(key).digest("hex"));
  if (!uid) return reply(401, { error: "bad-key" });

  const event = body?.event;
  if (!Object.hasOwn(EVENTS, event)) return reply(400, { error: "unknown-event" });
  const { status, from, type } = EVENTS[event];

  // One transaction decides, so two requests at once cannot tell the household twice.
  const result = await db.runTransaction(async (transaction) => {
    const userRef = db.doc(`users/${uid}`);
    const user = (await transaction.get(userRef)).data();
    if (!user?.householdId) return null;

    const current = user.status?.key ?? null;
    if (!from.includes(current)) return { applied: false, status: current, notified: 0 };

    const members = await transaction.get(
      db.collection("users").where("householdId", "==", user.householdId),
    );
    const others = members.docs.filter((member) => member.id !== uid).map((member) => member.id);

    transaction.update(userRef, { status: { key: status, note: "", updatedAt: new Date() } });
    return { applied: true, status, others, householdId: user.householdId, name: user.displayName ?? "" };
  });

  if (!result?.applied) return result ? reply(200, result) : reply(403, { error: "no-household" });

  // After the commit, so a failed alert never undoes the status. A saved item whose send failed is retried by the timer.
  const { others, householdId, name, ...applied } = result;
  const { sent } = await ping({
    db,
    messaging,
    userIds: others,
    // The inbox and the phone alert show taskTitle as their text.
    notification: { type, householdId, taskTitle: name },
  });
  return reply(200, { ...applied, notified: sent });
}
