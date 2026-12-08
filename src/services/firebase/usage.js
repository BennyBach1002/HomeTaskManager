import { doc, getDoc, increment } from "firebase/firestore";
import { db } from "./client";
import { MAX_DOCUMENTS, MAX_TASKS } from "./constants";

/* ------------------------------ Usage counters ------------------------------ */
// usage/{householdId} holds how many tasks and documents the household stores.
// src/firebase.rule refuses a create or delete that does not move the count.

const KINDS = {
  tasks: { max: MAX_TASKS, lastField: "lastTaskId" },
  documents: { max: MAX_DOCUMENTS, lastField: "lastDocumentId" },
};

export const LIMIT_REACHED = "usage/limit-reached";

// Gives a clear error before any upload. The rules are what enforce the limit.
export async function requireRoom(householdId, kind) {
  const snapshot = await getDoc(doc(db, "usage", householdId));
  const { max } = KINDS[kind];
  if (snapshot.data()?.[kind] >= max) {
    throw Object.assign(
      new Error(`This household already has ${max} ${kind}. Delete one first.`),
      { code: LIMIT_REACHED },
    );
  }
}

export function countRecord(batch, householdId, kind, recordId, step) {
  batch.update(doc(db, "usage", householdId), {
    [kind]: increment(step),
    [KINDS[kind].lastField]: recordId,
  });
}
