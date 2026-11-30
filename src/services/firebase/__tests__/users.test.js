import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  auth: { currentUser: null },
  db: {},
  storage: {},
}));

vi.mock("firebase/firestore", () => ({
  arrayUnion: vi.fn(),
  doc: vi.fn((db, ...path) => path.join("/")),
  getDoc: vi.fn(),
  serverTimestamp: vi.fn(() => "server-time"),
  updateDoc: vi.fn(),
  writeBatch: vi.fn(),
}));
vi.mock("firebase/storage", () => ({
  deleteObject: vi.fn(),
  getDownloadURL: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
}));
vi.mock("../client", () => client);
vi.mock("../utils", () => ({ logError: vi.fn(), createImageObjectId: vi.fn() }));

import { updateDoc } from "firebase/firestore";
import { updateMyStatus } from "../users";

describe("updateMyStatus", () => {
  beforeEach(() => {
    vi.mocked(updateDoc).mockReset();
    client.auth.currentUser = { uid: "u1" };
  });

  it("writes only the signed-in user's status", async () => {
    await updateMyStatus({ key: "home", note: " back " });

    expect(updateDoc).toHaveBeenCalledWith("users/u1", {
      status: { key: "home", note: "back", updatedAt: "server-time" },
    });
  });

  it("writes nothing for a bad status or a signed-out caller", async () => {
    await expect(updateMyStatus({ key: "nope" })).rejects.toThrow();
    client.auth.currentUser = null;
    await expect(updateMyStatus({ key: "home" })).rejects.toThrow("signed in");

    expect(updateDoc).not.toHaveBeenCalled();
  });
});
