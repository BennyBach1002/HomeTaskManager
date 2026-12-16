// Sets a member's status from their phone's home automation and tells the rest
// of the household. No Firebase imports, so the app's test runner can load it.
// The Admin SDK skips src/firebase.rule: the uid must come only from the key.
import { createHash } from "node:crypto";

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

export async function handlePresence({ db, keys, method, authorization, body }) {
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

  // One transaction, so two requests at once cannot tell the household twice.
  const result = await db.runTransaction(async (transaction) => {
    const userRef = db.doc(`users/${uid}`);
    const user = (await transaction.get(userRef)).data();
    if (!user?.householdId) return null;

    const current = user.status?.key ?? null;
    if (!from.includes(current)) return { applied: false, status: current, notified: 0 };

    const members = await transaction.get(
      db.collection("users").where("householdId", "==", user.householdId),
    );
    const others = members.docs.filter((member) => member.id !== uid);

    const now = new Date();
    transaction.update(userRef, { status: { key: status, note: "", updatedAt: now } });
    for (const member of others) {
      transaction.set(db.collection(`users/${member.id}/notifications`).doc(), {
        type,
        householdId: user.householdId,
        // The inbox and the phone alert show this field as their text.
        taskTitle: user.displayName ?? "",
        createdAt: now,
        readAt: null,
      });
    }
    return { applied: true, status, notified: others.length };
  });

  return result ? reply(200, result) : reply(403, { error: "no-household" });
}
