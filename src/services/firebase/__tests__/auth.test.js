import { beforeEach, describe, expect, it, vi } from "vitest";

// An in-memory Firestore that records every write of the sign-up batch.
const writes = vi.hoisted(() => []);

vi.mock("firebase/firestore", () => ({
  arrayUnion: (...values) => ({ arrayUnion: values }),
  doc: (_db, name, id) => ({ path: `${name}/${id}` }),
  getDoc: vi.fn(),
  serverTimestamp: () => "server-time",
  updateDoc: vi.fn(),
  writeBatch: () => {
    const pending = [];
    return {
      set: (ref, data) => pending.push({ op: "set", path: ref.path, data }),
      update: (ref, data) => pending.push({ op: "update", path: ref.path, data }),
      commit: async () => writes.push(...pending),
    };
  },
}));
vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: vi.fn(async (_auth, email) => ({
    user: { uid: "new-user", email },
  })),
  updateProfile: vi.fn(),
}));
vi.mock("firebase/storage", () => ({}));
vi.mock("../client", () => ({ auth: {}, db: {}, storage: {} }));

import { registerWithEmail } from "../auth";

describe("registerWithEmail", () => {
  beforeEach(() => writes.splice(0));

  it("creates a member profile with no household", async () => {
    await registerWithEmail({
      displayName: "New Person",
      email: "new@example.com",
      password: "secret1",
    });

    expect(writes).toEqual([
      {
        op: "set",
        path: "users/new-user",
        data: expect.objectContaining({ householdId: null, role: "member" }),
      },
    ]);
  });

  it("ignores a household or role the caller passes", async () => {
    await registerWithEmail({
      displayName: "New Person",
      email: "new@example.com",
      password: "secret1",
      householdId: "home-1",
      role: "admin",
    });

    expect(writes.filter((write) => write.path.startsWith("households/"))).toEqual([]);
    expect(writes[0].data).toMatchObject({ householdId: null, role: "member" });
  });
});
