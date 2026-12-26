import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  runTransaction,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const [firestoreRules, storageRules] = readFileSync("src/firebase.rule", "utf8")
  .split("\n//// storage\n");

let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-homemanager",
    firestore: { rules: firestoreRules },
    storage: { rules: storageRules },
  });
});
afterAll(() => env?.cleanup());

const seed = (write) =>
  env.withSecurityRulesDisabled((context) => write(context.firestore()));

beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (db) => {
    await setDoc(doc(db, "households/h1"), { name: "Home", memberIds: ["admin", "member"] });
    await setDoc(doc(db, "users/admin"), { householdId: "h1", role: "admin", myTasks: [] });
    await setDoc(doc(db, "users/member"), { householdId: "h1", role: "member", myTasks: [] });
    await setDoc(doc(db, "users/outsider"), { householdId: null, role: "member", myTasks: [] });
    await setDoc(doc(db, "usage/h1"), { tasks: 0, documents: 0 });
    await setDoc(doc(db, "invites/CODE"), {
      householdId: "h1",
      createdBy: "admin",
      usedBy: null,
      expiresAt: Timestamp.fromMillis(Date.now() + 3600_000),
    });
  });
});

const as = (uid, token = {}) => env.authenticatedContext(uid, token).firestore();

const KINDS = {
  tasks: { lastField: "lastTaskId", max: 50, data: { status: "pending", assignedTo: null } },
  documents: { lastField: "lastDocumentId", max: 30, data: { images: [] } },
};

function create(db, kind, id, { count = true } = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, kind, id), { householdId: "h1", ...KINDS[kind].data });
  if (count) {
    batch.update(doc(db, "usage/h1"), { [kind]: increment(1), [KINDS[kind].lastField]: id });
  }
  return batch.commit();
}

function remove(db, kind, id) {
  const batch = writeBatch(db);
  batch.delete(doc(db, kind, id));
  batch.update(doc(db, "usage/h1"), { [kind]: increment(-1), [KINDS[kind].lastField]: id });
  return batch.commit();
}

describe("outsiders", () => {
  it("cannot read or write household data", async () => {
    const anonymous = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonymous, "households/h1")));
    await assertFails(getDoc(doc(as("outsider"), "households/h1")));
    await assertFails(getDocs(query(collection(as("outsider"), "tasks"), where("householdId", "==", "h1"))));
    await assertFails(setDoc(doc(as("outsider"), "households/h1/apis/aqara"), { accessToken: "x" }));
    await assertFails(setDoc(doc(as("outsider"), "households/h2"), { memberIds: [] }));
  });

  it("cannot make themselves a member or an admin", async () => {
    await assertFails(updateDoc(doc(as("outsider"), "users/outsider"), { householdId: "h1" }));
    await assertFails(updateDoc(doc(as("member"), "users/member"), { role: "admin" }));
    await assertFails(setDoc(doc(as("new"), "users/new"), { householdId: null, role: "admin" }));
    await assertSucceeds(setDoc(doc(as("new"), "users/new"), { householdId: null, role: "member" }));
  });
});

describe("the smart home layout", () => {
  it("is open to every member of the household and nobody else", async () => {
    const path = "households/h1/smartHome/layout";
    const room = { rooms: { r1: { name: "Bedroom" } }, assignments: { "aqara:d1:1": "r1" } };
    await assertSucceeds(setDoc(doc(as("member"), path), room, { merge: true }));
    await assertSucceeds(getDoc(doc(as("member"), path)));
    await assertFails(getDoc(doc(as("outsider"), path)));
    await assertFails(setDoc(doc(as("outsider"), path), room, { merge: true }));
  });
});

describe.each(Object.keys(KINDS))("the %s limit", (kind) => {
  const { max } = KINDS[kind];

  it(`accepts number ${max} and refuses number ${max + 1}`, async () => {
    await seed((db) => updateDoc(doc(db, "usage/h1"), { [kind]: max - 1 }));
    await assertSucceeds(create(as("admin"), kind, "last"));
    await assertFails(create(as("admin"), kind, "over"));
  });

  it("refuses a create that does not move the count, or from a member", async () => {
    await assertFails(create(as("admin"), kind, "a", { count: false }));
    await assertFails(create(as("member"), kind, "a"));
  });

  it("refuses one step covering two records", async () => {
    const db = as("admin");
    const batch = writeBatch(db);
    batch.set(doc(db, kind, "a"), { householdId: "h1", ...KINDS[kind].data });
    batch.set(doc(db, kind, "b"), { householdId: "h1", ...KINDS[kind].data });
    batch.update(doc(db, "usage/h1"), { [kind]: increment(1), [KINDS[kind].lastField]: "a" });
    await assertFails(batch.commit());
  });

  it("lowers the count only with a delete", async () => {
    await assertSucceeds(create(as("admin"), kind, "a"));
    await assertFails(
      updateDoc(doc(as("admin"), "usage/h1"), { [kind]: 0, [KINDS[kind].lastField]: "a" }),
    );
    await assertSucceeds(remove(as("admin"), kind, "a"));
  });
});

describe("tasks", () => {
  it("lets a member take and complete a task, but not rename it", async () => {
    await assertSucceeds(create(as("admin"), "tasks", "t"));
    const task = doc(as("member"), "tasks/t");
    await assertFails(updateDoc(task, { title: "x" }));
    await assertSucceeds(updateDoc(task, { assignedTo: "member" }));
    await assertSucceeds(updateDoc(task, { status: "completed" }));
  });
});

describe("creating a task for someone", () => {
  it("passes with the counter, the assignee's list and their notification in one batch", async () => {
    const db = as("admin");
    const batch = writeBatch(db);
    batch.set(doc(db, "tasks/t"), { householdId: "h1", status: "pending", assignedTo: "member" });
    batch.update(doc(db, "usage/h1"), { tasks: increment(1), lastTaskId: "t" });
    batch.update(doc(db, "users/member"), { myTasks: arrayUnion("t") });
    batch.set(doc(collection(db, "users/member/notifications")), {
      type: "task_assigned",
      taskId: "t",
      householdId: "h1",
      readAt: null,
    });
    await assertSucceeds(batch.commit());
  });
});

describe("a removed member", () => {
  it("does not block deleting a task still assigned to them", async () => {
    await seed((db) => updateDoc(doc(db, "users/outsider"), { myTasks: ["t"] }));
    await assertSucceeds(updateDoc(doc(as("admin"), "users/outsider"), { myTasks: [] }));
  });
});

describe("documents", () => {
  it("lets a member record a payment only", async () => {
    await assertSucceeds(create(as("admin"), "documents", "d"));
    await assertFails(updateDoc(doc(as("member"), "documents/d"), { title: "x" }));
    await assertSucceeds(updateDoc(doc(as("member"), "documents/d"), { isPaid: true }));
  });
});

function join(db, uid) {
  return runTransaction(db, async (tx) => {
    await tx.get(doc(db, "invites/CODE"));
    tx.update(doc(db, "invites/CODE"), { usedBy: uid });
    tx.update(doc(db, "users", uid), { householdId: "h1", inviteCode: "CODE", role: "member" });
    tx.update(doc(db, "households/h1"), { memberIds: arrayUnion(uid) });
  });
}

describe("joining", () => {
  const verified = { email_verified: true };
  const fill = (count) =>
    seed((db) =>
      updateDoc(doc(db, "households/h1"), {
        memberIds: Array.from({ length: count }, (_, i) => `m${i}`),
      }),
    );

  it("needs a verified email", async () => {
    await assertFails(join(as("outsider", { email_verified: false }), "outsider"));
    await assertSucceeds(join(as("outsider", verified), "outsider"));
  });

  it("accepts the 10th member and refuses the 11th", async () => {
    await fill(10);
    await assertFails(join(as("outsider", verified), "outsider"));
    await fill(9);
    await assertSucceeds(join(as("outsider", verified), "outsider"));
  });

  it("cannot skip the memberIds update", async () => {
    const db = as("outsider", verified);
    const batch = writeBatch(db);
    batch.update(doc(db, "invites/CODE"), { usedBy: "outsider" });
    batch.update(doc(db, "users/outsider"), { householdId: "h1", inviteCode: "CODE", role: "member" });
    await assertFails(batch.commit());
  });
});

describe("storage", () => {
  const upload = (uid) =>
    uploadBytes(
      ref(env.authenticatedContext(uid).storage(), "documents/d/images/photo"),
      new Uint8Array([1]),
      { contentType: "image/png" },
    );

  it("lets only a household admin add document photos", async () => {
    await assertFails(upload("outsider"));
    await assertFails(upload("member"));
    await assertSucceeds(upload("admin"));
  });
});
