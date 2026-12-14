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
  onAuthStateChanged: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("firebase/storage", () => ({}));
vi.mock("../client", () => ({ auth: { currentUser: { uid: "u1" } }, db: {}, storage: {} }));
const disablePush = vi.hoisted(() => vi.fn());
vi.mock("../push", () => ({ disablePush }));

import { onAuthStateChanged, signOut, updateProfile } from "firebase/auth";
import { observeAuthState, registerWithEmail, signOutUser } from "../auth";

describe("signOutUser", () => {
  it("removes this device's alerts before signing out", async () => {
    disablePush.mockResolvedValueOnce();
    await signOutUser();
    expect(disablePush).toHaveBeenCalledWith("u1");
    expect(disablePush.mock.invocationCallOrder[0]).toBeLessThan(
      signOut.mock.invocationCallOrder[0],
    );
  });

  it("still signs out when removing the alerts fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    signOut.mockClear();
    disablePush.mockRejectedValueOnce(new Error("offline"));
    await signOutUser();
    expect(signOut).toHaveBeenCalled();
  });
});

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

describe("observeAuthState during sign-up", () => {
  it("announces the new account only after its profile is written", async () => {
    writes.splice(0);
    let finishName;
    updateProfile.mockImplementationOnce(() => new Promise((resolve) => (finishName = resolve)));
    const seen = [];
    observeAuthState(() => seen.push(writes.length));
    const announce = onAuthStateChanged.mock.calls.at(-1)[1];

    const done = registerWithEmail({
      displayName: "New Person",
      email: "new@example.com",
      password: "secret1",
    });
    const announced = announce({ uid: "u1" });
    await vi.waitFor(() => expect(finishName).toBeDefined());
    expect(seen).toEqual([]);

    finishName();
    await Promise.all([done, announced]);
    expect(seen).toEqual([1]);
  });
});
