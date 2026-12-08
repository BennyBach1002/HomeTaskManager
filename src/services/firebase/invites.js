import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import { auth, db } from "./client";
import { logError, toISO } from "./utils";

/* ----------------------------- Invites ----------------------------- */

// invites/{code}: { householdId, createdBy, createdAt, expiresAt, usedBy }. A code
// works while usedBy is null and expiresAt is in the future. There is no status field.
//
// Every check in this file runs in the browser. The Firestore rules do not enforce
// single use, expiry, admin-only creation or the member role, so anyone who calls
// Firestore directly can skip them.

// No 0, O, 1, I or L, so a code read aloud or copied by hand cannot be misread.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 10;
const CODE_PATTERN = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);
// Bytes at or above this are skipped, so every character is equally likely.
const UNBIASED_LIMIT = 256 - (256 % ALPHABET.length);
const LIFETIME_MS = 48 * 60 * 60 * 1000;

// Error codes callers branch on. "invalid" covers wrong, unknown, expired and used
// codes alike, so a guesser learns nothing about which codes exist.
export const INVITE_INVALID = "invite/invalid";
export const INVITE_ALREADY_IN_HOUSEHOLD = "invite/already-in-household";
export const INVITE_EMAIL_UNVERIFIED = "invite/email-unverified";

const inviteError = (code, message) => Object.assign(new Error(message), { code });

function generateInviteCode() {
  let code = "";
  while (code.length < CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) {
      if (byte < UNBIASED_LIMIT && code.length < CODE_LENGTH) {
        code += ALPHABET[byte % ALPHABET.length];
      }
    }
  }
  return code;
}

// "abcde-fghjk", "ABCDE FGHJK" and "ABCDEFGHJK" are the same code.
const normalizeInviteCode = (input) =>
  String(input ?? "").toUpperCase().replace(/[\s-]/g, "");

// Shown in two groups of five so it is easier to read out.
export const formatInviteCode = (code) => `${code.slice(0, 5)}-${code.slice(5)}`;

// The expiry comes from this browser's clock. Returns { code, expiresAt } with
// expiresAt as an ISO string.
export async function createInvite(householdId) {
  if (!householdId) throw new Error("A household is required.");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to invite someone.");
  const code = generateInviteCode();
  const expiresAt = Timestamp.fromMillis(Date.now() + LIFETIME_MS);
  try {
    // 31^10 possible codes, so this setDoc overwriting an existing invite is not a
    // practical risk.
    await setDoc(doc(db, "invites", code), {
      householdId,
      createdBy: uid,
      createdAt: serverTimestamp(),
      expiresAt,
      usedBy: null,
    });
    return { code, expiresAt: toISO(expiresAt) };
  } catch (err) {
    logError("createInvite", err);
    throw err;
  }
}

// Sends the household's unused, unexpired codes as [{ code, expiresAt }], the one
// that lasts longest first. Equality filters only, so no composite index is needed.
// A code that expires while the listener is open stays in the list until the next
// snapshot.
export function observeHouseholdInvites(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "invites"),
      where("householdId", "==", householdId),
      where("usedBy", "==", null),
    );
    return onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        onChange(
          snap.docs
            .map((d) => ({ code: d.id, expiresAt: d.data().expiresAt }))
            .filter(({ expiresAt }) => expiresAt?.toMillis?.() > now)
            .sort((a, b) => b.expiresAt.toMillis() - a.expiresAt.toMillis())
            .map(({ code, expiresAt }) => ({ code, expiresAt: toISO(expiresAt) })),
        );
      },
      (err) => {
        logError("observeHouseholdInvites", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeHouseholdInvites", err);
    throw err;
  }
}

export async function cancelInvite(code) {
  try {
    await deleteDoc(doc(db, "invites", code));
  } catch (err) {
    logError("cancelInvite", err);
    throw err;
  }
}

// Joins the signed-in user to the code's household and resolves to its id. A
// transaction rather than a batch: if two people use one code at once, Firestore
// retries the later one, which then reads usedBy and is refused.
//
// Expiry is checked against this browser's clock, not server time. A clock that is
// wrong by an hour accepts or refuses a code an hour off. Only a security rule using
// request.time could check server time.
export async function joinHouseholdWithInvite(input) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to join a household.");
  const code = normalizeInviteCode(input);
  if (!CODE_PATTERN.test(code)) {
    throw inviteError(INVITE_INVALID, "This invitation code does not work.");
  }
  try {
    // The rules read email_verified from the ID token, so a fresh one is needed
    // right after the link is clicked.
    await auth.currentUser.reload();
    if (!auth.currentUser.emailVerified) {
      throw inviteError(INVITE_EMAIL_UNVERIFIED, "Verify your email before joining.");
    }
    await auth.currentUser.getIdToken(true);
    return await runTransaction(db, async (tx) => {
      const inviteRef = doc(db, "invites", code);
      const userRef = doc(db, "users", uid);
      const invite = await tx.get(inviteRef);
      const user = await tx.get(userRef);
      if (!user.exists()) throw new Error("No account profile was found.");
      if (user.data().householdId) {
        throw inviteError(
          INVITE_ALREADY_IN_HOUSEHOLD,
          "This account already belongs to a household.",
        );
      }
      const data = invite.exists() ? invite.data() : null;
      if (
        !data?.householdId ||
        data.usedBy != null ||
        !(data.expiresAt?.toMillis?.() > Date.now())
      ) {
        throw inviteError(INVITE_INVALID, "This invitation code does not work.");
      }
      tx.update(inviteRef, { usedBy: uid });
      tx.update(userRef, {
        householdId: data.householdId,
        inviteCode: code,
        role: "member",
      });
      tx.update(doc(db, "households", data.householdId), {
        memberIds: arrayUnion(uid),
      });
      return data.householdId;
    });
  } catch (err) {
    logError("joinHouseholdWithInvite", err);
    throw err;
  }
}
