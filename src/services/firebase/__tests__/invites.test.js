import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// An in-memory Firestore. A transaction applies its writes only when its callback
// resolves, as the real one does.
const store = vi.hoisted(() => new Map());
const listener = vi.hoisted(() => ({ next: null, filters: [] }));
const client = vi.hoisted(() => ({ auth: { currentUser: null }, db: {} }));

vi.mock("firebase/firestore", () => {
  class Timestamp {
    constructor(ms) {
      this.ms = ms;
    }
    static fromMillis(ms) {
      return new Timestamp(ms);
    }
    toMillis() {
      return this.ms;
    }
    toDate() {
      return new Date(this.ms);
    }
  }
  const snapshotOf = (path) => ({
    id: path.split("/")[1],
    exists: () => store.has(path),
    data: () => store.get(path),
  });
  const merge = (path, data) => {
    const next = { ...store.get(path) };
    for (const [key, value] of Object.entries(data)) {
      next[key] = value?.arrayUnion
        ? [...new Set([...(next[key] ?? []), value.arrayUnion])]
        : value;
    }
    store.set(path, next);
  };
  return {
    Timestamp,
    arrayUnion: (value) => ({ arrayUnion: value }),
    collection: (_db, name) => name,
    doc: (_db, ...path) => path.join("/"),
    where: (field, op, value) => ({ field, op, value }),
    query: (name, ...filters) => {
      listener.filters = filters;
      return name;
    },
    onSnapshot: vi.fn((_query, next) => {
      listener.next = next;
      return () => {};
    }),
    serverTimestamp: () => "server-time",
    setDoc: vi.fn(async (path, data) => store.set(path, data)),
    deleteDoc: vi.fn(async (path) => store.delete(path)),
    runTransaction: vi.fn(async (_db, callback) => {
      const writes = [];
      const result = await callback({
        get: async (path) => snapshotOf(path),
        update: (path, data) => writes.push([path, data]),
      });
      writes.forEach(([path, data]) => merge(path, data));
      return result;
    }),
  };
});
vi.mock("../client", () => client);
vi.mock("../utils", async (importOriginal) => ({
  ...(await importOriginal()),
  logError: vi.fn(),
}));

import { Timestamp, runTransaction } from "firebase/firestore";
import {
  INVITE_ALREADY_IN_HOUSEHOLD,
  INVITE_INVALID,
  cancelInvite,
  createInvite,
  formatInviteCode,
  joinHouseholdWithInvite,
  observeHouseholdInvites,
} from "../invites";

const NOW = new Date("2026-11-27T10:00:00.000Z").getTime();
const HOUR = 60 * 60 * 1000;
const CODE = "ABCDE23456";
// A signed-in account that has clicked its verification link.
const verified = (uid, emailVerified = true) => ({
  uid,
  emailVerified,
  reload: async () => {},
  getIdToken: async () => "token",
});

const invite = (extra) => ({
  householdId: "h1",
  createdBy: "admin-1",
  createdAt: "server-time",
  expiresAt: Timestamp.fromMillis(NOW + HOUR),
  usedBy: null,
  ...extra,
});
const snapshotDoc = (id, data) => ({ id, data: () => data });

beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  client.auth.currentUser = verified("new-1");
  store.set("households/h1", { memberIds: ["admin-1"] });
  store.set("users/new-1", { householdId: null, role: "member" });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("joining with an unverified email", () => {
  it("is refused before anything is written", async () => {
    client.auth.currentUser = verified("new-1", false);
    store.set(`invites/${CODE}`, invite());

    await expect(joinHouseholdWithInvite(CODE)).rejects.toMatchObject({
      code: "invite/email-unverified",
    });
    expect(runTransaction).not.toHaveBeenCalled();
  });
});

describe("createInvite", () => {
  it("writes invites/{code} with the household, creator and an expiry 48 hours ahead", async () => {
    client.auth.currentUser = { uid: "admin-1" };
    const { code, expiresAt } = await createInvite("h1");

    expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/);
    expect(expiresAt).toBe("2026-11-29T10:00:00.000Z");
    expect([...store.keys()]).toContain(`invites/${code}`);
    expect(store.get(`invites/${code}`)).toEqual({
      householdId: "h1",
      createdBy: "admin-1",
      createdAt: "server-time",
      expiresAt: expect.objectContaining({ ms: NOW + 48 * HOUR }),
      usedBy: null,
    });
  });

  it("skips random bytes that would favour some characters", async () => {
    // 248 to 255 would map onto the first 8 characters a second time.
    const bytes = [255, 248, 0, 30, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
    vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
      array.set(bytes.splice(0, array.length));
      return array;
    });

    const { code } = await createInvite("h1");

    // 0 -> "2", 30 -> "Z", then 1..8 -> "3".."A".
    expect(code).toBe("2Z3456789A");
  });

  it("refuses without a signed-in user and writes nothing", async () => {
    client.auth.currentUser = null;
    await expect(createInvite("h1")).rejects.toThrow();
    expect([...store.keys()].some((key) => key.startsWith("invites/"))).toBe(false);
  });
});

describe("formatInviteCode", () => {
  it("splits the code into two groups of five", () => {
    expect(formatInviteCode(CODE)).toBe("ABCDE-23456");
  });
});

describe("observeHouseholdInvites", () => {
  it("asks only for the household's unused codes, with equality filters", () => {
    observeHouseholdInvites("h1", vi.fn());
    expect(listener.filters).toEqual([
      { field: "householdId", op: "==", value: "h1" },
      { field: "usedBy", op: "==", value: null },
    ]);
  });

  it("drops expired codes and sends the longest-lasting first", () => {
    const onChange = vi.fn();
    observeHouseholdInvites("h1", onChange);

    listener.next({
      docs: [
        snapshotDoc("SOON234567", invite({ expiresAt: Timestamp.fromMillis(NOW + HOUR) })),
        snapshotDoc("GONE234567", invite({ expiresAt: Timestamp.fromMillis(NOW - 1) })),
        snapshotDoc("LATE234567", invite({ expiresAt: Timestamp.fromMillis(NOW + 40 * HOUR) })),
        snapshotDoc("NONE234567", invite({ expiresAt: null })),
      ],
    });

    expect(onChange).toHaveBeenCalledWith([
      { code: "LATE234567", expiresAt: "2026-11-29T02:00:00.000Z" },
      { code: "SOON234567", expiresAt: "2026-11-27T11:00:00.000Z" },
    ]);
  });
});

describe("cancelInvite", () => {
  it("deletes the invite", async () => {
    store.set(`invites/${CODE}`, invite());
    await cancelInvite(CODE);
    expect(store.has(`invites/${CODE}`)).toBe(false);
  });
});

describe("joinHouseholdWithInvite", () => {
  it("marks the code used, puts the user in the household as a member and adds them to memberIds", async () => {
    store.set(`invites/${CODE}`, invite());

    await expect(joinHouseholdWithInvite(CODE)).resolves.toBe("h1");

    expect(store.get(`invites/${CODE}`)).toEqual(invite({ usedBy: "new-1" }));
    expect(store.get("users/new-1")).toEqual({
      householdId: "h1",
      inviteCode: CODE,
      role: "member",
    });
    expect(store.get("households/h1")).toEqual({ memberIds: ["admin-1", "new-1"] });
  });

  it("makes a former admin a member", async () => {
    store.set(`invites/${CODE}`, invite());
    store.set("users/new-1", { householdId: null, role: "admin" });

    await joinHouseholdWithInvite(CODE);

    expect(store.get("users/new-1").role).toBe("member");
  });

  it.each([" abcde-23456 ", "ABCDE 23456", "abcde23456"])(
    "accepts the code typed as %j",
    async (typed) => {
      store.set(`invites/${CODE}`, invite());
      await expect(joinHouseholdWithInvite(typed)).resolves.toBe("h1");
      expect(store.get("users/new-1").inviteCode).toBe(CODE);
    },
  );

  const unchanged = () => {
    expect(store.get("users/new-1")).toEqual({ householdId: null, role: "member" });
    expect(store.get("households/h1")).toEqual({ memberIds: ["admin-1"] });
  };

  it.each([
    ["expired", invite({ expiresAt: Timestamp.fromMillis(NOW) })],
    ["used", invite({ usedBy: "someone-else" })],
    ["unknown", undefined],
  ])("refuses an %s code as invalid and writes nothing", async (_case, data) => {
    if (data) store.set(`invites/${CODE}`, data);

    await expect(joinHouseholdWithInvite(CODE)).rejects.toMatchObject({
      code: INVITE_INVALID,
    });

    unchanged();
    if (data) expect(store.get(`invites/${CODE}`)).toEqual(data);
  });

  it.each(["", "ABCDE2345", "ABCDE234567", "ABCDE0O1IL", "ABCDE2345!"])(
    "refuses %j as invalid without reading Firestore",
    async (typed) => {
      await expect(joinHouseholdWithInvite(typed)).rejects.toMatchObject({
        code: INVITE_INVALID,
      });
      expect(runTransaction).not.toHaveBeenCalled();
      unchanged();
    },
  );

  it("refuses a user who already has a household and leaves the code unused", async () => {
    store.set(`invites/${CODE}`, invite());
    store.set("users/new-1", { householdId: "h2", role: "admin" });

    await expect(joinHouseholdWithInvite(CODE)).rejects.toMatchObject({
      code: INVITE_ALREADY_IN_HOUSEHOLD,
    });

    expect(store.get(`invites/${CODE}`)).toEqual(invite());
    expect(store.get("users/new-1")).toEqual({ householdId: "h2", role: "admin" });
    expect(store.get("households/h1")).toEqual({ memberIds: ["admin-1"] });
  });

  it("lets only the first of two people use a code", async () => {
    store.set(`invites/${CODE}`, invite());
    store.set("users/new-2", { householdId: null, role: "member" });

    await joinHouseholdWithInvite(CODE);
    client.auth.currentUser = verified("new-2");

    await expect(joinHouseholdWithInvite(CODE)).rejects.toMatchObject({
      code: INVITE_INVALID,
    });
    expect(store.get("users/new-2")).toEqual({ householdId: null, role: "member" });
    expect(store.get("households/h1")).toEqual({ memberIds: ["admin-1", "new-1"] });
  });

  it("refuses without a signed-in user", async () => {
    client.auth.currentUser = null;
    store.set(`invites/${CODE}`, invite());
    await expect(joinHouseholdWithInvite(CODE)).rejects.toThrow();
    expect(store.get(`invites/${CODE}`)).toEqual(invite());
  });

  it("passes on a Firestore failure, such as permission-denied", async () => {
    store.set(`invites/${CODE}`, invite());
    vi.mocked(runTransaction).mockRejectedValueOnce(
      Object.assign(new Error("denied"), { code: "permission-denied" }),
    );
    await expect(joinHouseholdWithInvite(CODE)).rejects.toMatchObject({
      code: "permission-denied",
    });
  });
});
